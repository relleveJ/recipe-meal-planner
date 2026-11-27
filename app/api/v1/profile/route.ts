import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const ALLOWED_ALLERGENS = [
  "peanut",
  "tree nut",
  "milk",
  "egg",
  "wheat/gluten",
  "soy",
  "fish",
  "shellfish",
  "sesame",
] as const;

export const DIETARY_PREFERENCES = [
  "none",
  "vegetarian",
  "vegan",
  "pescatarian",
] as const;

// Zod schema for updating profile (FR-05)
const patchProfileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name must be between 1 and 100 characters")
    .max(100, "Full name must be between 1 and 100 characters")
    .optional(),
  city: z
    .string()
    .trim()
    .max(100, "City must be up to 100 characters")
    .nullable()
    .optional()
    .transform((val) => (val === "" ? null : val)),
  daily_calorie_goal: z
    .number()
    .int("Calorie goal must be a whole number")
    .min(500, "Calorie goal must be between 500 and 10000")
    .max(10000, "Calorie goal must be between 500 and 10000")
    .nullable()
    .optional(),
  dietary_preference: z.enum(DIETARY_PREFERENCES).optional(),
  allergens: z.array(z.enum(ALLOWED_ALLERGENS)).optional(),
  weekly_email: z.boolean().optional(),
});

// GET /api/v1/profile - Member endpoint (FR-05)
export async function GET() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view your profile");
  }
  if (auth instanceof Response) {
    return auth;
  }
  const { user, supabase } = auth;

  try {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("full_name, city, daily_calorie_goal, dietary_preference, allergens, weekly_email, role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      return handleError(error);
    }

    return NextResponse.json({
      profile: {
        full_name: profile?.full_name ?? "",
        city: profile?.city ?? null,
        daily_calorie_goal: profile?.daily_calorie_goal ?? null,
        dietary_preference: profile?.dietary_preference ?? "none",
        allergens: profile?.allergens ?? [],
        weekly_email: profile?.weekly_email ?? false,
        role: profile?.role ?? "member",
        is_active: profile?.is_active ?? true,
      },
      email: user.email ?? "",
    });
  } catch (e) {
    return handleError(e);
  }
}

// PATCH /api/v1/profile - Member endpoint (FR-05)
export async function PATCH(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to update your profile");
  }
  if (auth instanceof Response) {
    return auth;
  }
  const { user, supabase } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const result = patchProfileSchema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid input";
    return errorResponse(400, "BAD_REQUEST", message);
  }

  const updates = result.data;
  if (Object.keys(updates).length === 0) {
    return errorResponse(400, "BAD_REQUEST", "No update fields provided");
  }

  try {
    let { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("full_name, city, daily_calorie_goal, dietary_preference, allergens, weekly_email, role, is_active")
      .maybeSingle();

    if (!data && !error) {
      // Profile row didn't exist yet, create it
      const { data: inserted, error: insertErr } = await supabase
        .from("profiles")
        .insert({ id: user.id, ...updates })
        .select("full_name, city, daily_calorie_goal, dietary_preference, allergens, weekly_email, role, is_active")
        .single();
      data = inserted;
      error = insertErr;
    }

    if (error) {
      return handleError(error);
    }

    if (!data) {
      return errorResponse(500, "INTERNAL", "Failed to retrieve profile");
    }

    return NextResponse.json({
      profile: {
        full_name: data.full_name,
        city: data.city,
        daily_calorie_goal: data.daily_calorie_goal,
        dietary_preference: data.dietary_preference,
        allergens: data.allergens,
        weekly_email: data.weekly_email,
        role: data.role,
        is_active: data.is_active ?? true,
      },
      email: user.email ?? "",
    });
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/v1/profile - Member endpoint (FR-06)
// Deletes user from auth.users via service-role admin client; all member tables cascade.
export async function DELETE() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to delete your account");
  }
  if (auth instanceof Response) {
    return auth;
  }
  const { user } = auth;

  try {
    const adminClient = createAdminClient();
    const { error } = await adminClient.auth.admin.deleteUser(user.id);
    if (error) {
      return handleError(error);
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
