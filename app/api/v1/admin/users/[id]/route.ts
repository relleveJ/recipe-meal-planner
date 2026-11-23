import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { errorResponse, handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

const updateUserSchema = z.object({
  active: z.boolean(),
});

type RouteProps = {
  params: Promise<{ id: string }>;
};

// PATCH /api/v1/admin/users/[id] (Admin only, FR-26)
export async function PATCH(req: NextRequest, { params }: RouteProps) {
  const auth = await requireAdmin();
  if (auth instanceof Response) {
    return auth;
  }
  const { user: currentAdmin } = auth;
  const { id: targetId } = await params;

  if (targetId === currentAdmin.id) {
    return errorResponse(400, "BAD_REQUEST", "You cannot deactivate your own admin account");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  const { active } = parsed.data;

  try {
    const admin = createAdminClient();

    // Check target profile
    const { data: targetProfile, error: getErr } = await admin
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", targetId)
      .maybeSingle();

    if (getErr) return handleError(getErr);
    if (!targetProfile) {
      return errorResponse(404, "NOT_FOUND", "User not found");
    }

    if (targetProfile.role === "admin") {
      return errorResponse(400, "BAD_REQUEST", "Cannot deactivate an administrator account");
    }

    // 1. Update Supabase Auth ban status
    const banDuration = active ? "none" : "876000h";
    const { error: authErr } = await admin.auth.admin.updateUserById(targetId, {
      ban_duration: banDuration,
    });

    if (authErr) return handleError(authErr);

    // 2. Update profiles table is_active column
    const { error: profUpdateErr } = await admin
      .from("profiles")
      .update({ is_active: active })
      .eq("id", targetId);

    if (profUpdateErr) return handleError(profUpdateErr);

    return NextResponse.json({ ok: true, active });
  } catch (err) {
    return handleError(err);
  }
}
