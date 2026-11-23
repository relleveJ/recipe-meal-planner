import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { mondayOf, addDays } from "@/lib/dates";
import { buildGroceryList } from "@/lib/grocery";
import { buildPlanEmail } from "@/lib/email/plan-email";
import { sendEmail } from "@/lib/services/gmail";
import { logEmail } from "@/lib/email-log";

const SLOT_ORDER: Record<string, number> = {
  breakfast: 1,
  lunch: 2,
  dinner: 3,
  snack: 4,
};

// GET or POST /api/v1/cron/weekly-email (Cron, FR-22)
export async function GET(req: NextRequest) {
  return handleWeeklyCron(req);
}

export async function POST(req: NextRequest) {
  return handleWeeklyCron(req);
}

async function handleWeeklyCron(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return errorResponse(401, "UNAUTHORIZED", "Invalid or missing cron authorization");
  }

  try {
    const admin = createAdminClient();

    // Default target week: the upcoming Monday
    // Since cron fires Sunday at 00:00 UTC (08:00 PHT), the upcoming Monday is tomorrow (addDays(mondayOf(today), 7))
    const todayStr = new Date().toISOString().split("T")[0];
    const targetWeek = req.nextUrl.searchParams.get("week") || addDays(mondayOf(todayStr), 7);

    // Fetch active users who opted in to weekly email
    const { data: profiles, error: profError } = await admin
      .from("profiles")
      .select("id, full_name")
      .eq("weekly_email", true)
      .eq("is_active", true);

    if (profError) return handleError(profError);

    const candidates = profiles ?? [];
    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const p of candidates) {
      // 1. Skip if an email of kind "weekly" was already successfully sent for this week
      const { data: existingLog } = await admin
        .from("email_logs")
        .select("id")
        .eq("user_id", p.id)
        .eq("kind", "weekly")
        .eq("week_start", targetWeek)
        .eq("status", "sent")
        .maybeSingle();

      if (existingLog) {
        skipped++;
        continue;
      }

      // 2. Lookup member's email address
      const { data: userData } = await admin.auth.admin.getUserById(p.id);
      const recipient = userData?.user?.email;

      if (!recipient) {
        skipped++;
        continue;
      }

      // 3. Fetch meal plan for target week
      const { data: plan } = await admin
        .from("meal_plans")
        .select("id")
        .eq("user_id", p.id)
        .eq("week_start", targetWeek)
        .maybeSingle();

      let planItemsRaw: {
        plan_date: string;
        slot: string;
        recipe_id: string;
        recipe_title: string;
        servings: number;
      }[] = [];

      if (plan) {
        const { data: items } = await admin
          .from("meal_plan_items")
          .select("plan_date, slot, recipe_id, recipe_title, servings")
          .eq("plan_id", plan.id);
        planItemsRaw = items ?? [];
      }

      planItemsRaw.sort((a, b) => {
        if (a.plan_date !== b.plan_date) {
          return a.plan_date.localeCompare(b.plan_date);
        }
        return (SLOT_ORDER[a.slot] ?? 99) - (SLOT_ORDER[b.slot] ?? 99);
      });

      // 4. Fetch pantry items
      const { data: pantryItems } = await admin
        .from("pantry_items")
        .select("name, quantity")
        .eq("user_id", p.id);

      // 5. Build groceries
      const groceriesRaw = await buildGroceryList(
        planItemsRaw.map((it) => ({ recipe_id: it.recipe_id, servings: it.servings })),
        pantryItems ?? [],
        { userId: p.id, db: admin }
      );

      // 6. Format and build email template
      const emailPlanItems = planItemsRaw.map((it) => ({
        date: it.plan_date,
        slot: it.slot,
        title: it.recipe_title,
        servings: Number(it.servings) || 1,
      }));

      const emailGroceries = groceriesRaw.map((g) => ({
        name: g.name,
        quantity: g.quantity,
      }));

      const { subject, html } = buildPlanEmail({
        name: p.full_name || "",
        weekStart: targetWeek,
        items: emailPlanItems,
        groceries: emailGroceries,
      });

      // 7. Send email via Gmail SMTP
      const sendRes = await sendEmail({
        to: recipient,
        subject,
        html,
      });

      if (sendRes.ok) {
        await logEmail({
          userId: p.id,
          recipient,
          subject,
          kind: "weekly",
          weekStart: targetWeek,
          status: "sent",
        });
        sent++;
      } else {
        await logEmail({
          userId: p.id,
          recipient,
          subject,
          kind: "weekly",
          weekStart: targetWeek,
          status: "failed",
          error: sendRes.error || "Cron send failed",
        });
        failed++;
      }
    }

    return NextResponse.json({
      ok: true,
      weekStart: targetWeek,
      attempted: candidates.length,
      sent,
      failed,
      skipped,
    });
  } catch (err) {
    return handleError(err);
  }
}
