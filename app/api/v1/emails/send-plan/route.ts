import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { mondayOf } from "@/lib/dates";
import { buildGroceryList } from "@/lib/grocery";
import { getRecipe } from "@/lib/recipes";
import { buildPlanEmail } from "@/lib/email/plan-email";
import { sendEmail } from "@/lib/services/gmail";
import { logEmail } from "@/lib/email-log";

const sendPlanSchema = z.object({
  week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  mode: z.enum(["planner", "grocery"]).optional().default("grocery"),
});

const SLOT_ORDER: Record<string, number> = {
  breakfast: 1,
  lunch: 2,
  dinner: 3,
  snack: 4,
};

// POST /api/v1/emails/send-plan (Member, FR-12)
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to email your plan");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  // The recipient is ALWAYS the signed-in user's own validated email (user.email); never read it from request
  const emailCheck = z.string().email().safeParse(user.email);
  if (!emailCheck.success) {
    return errorResponse(400, "BAD_REQUEST", "No valid email address associated with this account");
  }
  const recipientEmail = emailCheck.data;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const parsed = sendPlanSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  const { week, mode } = parsed.data;
  const weekStart = mondayOf(week);

  try {
    // 0. Prevent accidental rapid duplicate submissions for the same week (20s cooldown)
    try {
      const admin = createAdminClient();
      const cutoffIso = new Date(Date.now() - 20_000).toISOString();
      const { data: recentLog } = await admin
        .from("email_logs")
        .select("id")
        .eq("user_id", user.id)
        .eq("week_start", weekStart)
        .eq("kind", "plan")
        .eq("status", "sent")
        .gte("created_at", cutoffIso)
        .limit(1)
        .maybeSingle();

      if (recentLog) {
        return errorResponse(
          429,
          "RATE_LIMITED",
          "Your meal plan email for this week was just sent. Please wait a moment before sending again.",
        );
      }
    } catch {
      // Non-blocking if admin logging check isn't configured
    }

    // 1. Fetch user profile for name
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    // 2. Fetch meal plan for that week
    const { data: plan } = await supabase
      .from("meal_plans")
      .select("id")
      .eq("user_id", user.id)
      .eq("week_start", weekStart)
      .maybeSingle();

    let planItemsRaw: {
      plan_date: string;
      slot: string;
      recipe_id: string;
      recipe_title: string;
      servings: number;
    }[] = [];

    if (plan) {
      const { data: items } = await supabase
        .from("meal_plan_items")
        .select("plan_date, slot, recipe_id, recipe_title, servings")
        .eq("plan_id", plan.id);
      planItemsRaw = items ?? [];
    }

    if (planItemsRaw.length === 0) {
      return errorResponse(
        400,
        "BAD_REQUEST",
        "Your weekly plan has no scheduled meals for this week. Add at least one meal before emailing.",
      );
    }

    // Sort plan items by date then slot
    planItemsRaw.sort((a, b) => {
      if (a.plan_date !== b.plan_date) {
        return a.plan_date.localeCompare(b.plan_date);
      }
      return (SLOT_ORDER[a.slot] ?? 99) - (SLOT_ORDER[b.slot] ?? 99);
    });

    // 3. Enrich meal items with useful recipe metadata (category, cuisine) + fetch pantry items
    const uniqueRecipeIds = Array.from(new Set(planItemsRaw.map((i) => i.recipe_id)));
    const recipeDetailsMap = new Map<string, string>();

    const [, pantryRes] = await Promise.all([
      Promise.all(
        uniqueRecipeIds.map(async (rid) => {
          try {
            const rec = await getRecipe(rid, { userId: user.id, db: supabase });
            if (rec) {
              const desc = [rec.category, rec.area].filter(Boolean).join(" • ");
              if (desc) recipeDetailsMap.set(rid, desc);
            }
          } catch {
            // Optional metadata
          }
        }),
      ),
      supabase
        .from("pantry_items")
        .select("name, quantity")
        .eq("user_id", user.id),
    ]);

    const pantryItems = pantryRes.data ?? [];

    // 4. Build consolidated grocery list
    const groceriesRaw = await buildGroceryList(
      planItemsRaw.map((p) => ({ recipe_id: p.recipe_id, servings: p.servings })),
      pantryItems,
      { userId: user.id, db: supabase },
    );

    // 5. Format for buildPlanEmail (day-by-day Monday-Sunday schedule + grocery checklist)
    const emailPlanItems = planItemsRaw.map((item) => ({
      date: item.plan_date,
      slot: item.slot,
      title: item.recipe_title,
      servings: Number(item.servings) || 1,
      recipeId: item.recipe_id,
      description: recipeDetailsMap.get(item.recipe_id) ?? null,
    }));

    const emailGroceries = groceriesRaw.map((g) => ({
      name: g.name,
      quantity: g.quantity,
    }));

    const { subject, html } = buildPlanEmail({
      name: profile?.full_name || "",
      weekStart,
      items: emailPlanItems,
      groceries: emailGroceries,
      mode,
    });

    // 6. Send email via Gmail SMTP and log (FR-23, FR-24)
    const sendResult = await sendEmail({
      to: recipientEmail,
      subject,
      html,
    });

    if (!sendResult.ok) {
      await logEmail({
        userId: user.id,
        recipient: recipientEmail,
        subject,
        kind: "plan",
        weekStart,
        status: "failed",
        error: sendResult.error || "Failed to send email",
      });

      return errorResponse(
        502,
        "BAD_GATEWAY",
        "We could not send the email. Please try again.",
      );
    }

    await logEmail({
      userId: user.id,
      recipient: recipientEmail,
      subject,
      kind: "plan",
      weekStart,
      status: "sent",
    });

    return NextResponse.json({ ok: true, messageId: sendResult.id });
  } catch (e) {
    return handleError(e);
  }
}
