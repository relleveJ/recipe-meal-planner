import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { errorResponse, handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

const updateUserSchema = z
  .object({
    active: z.boolean().optional(),
    role: z.enum(["member", "admin"]).optional(),
  })
  .refine((data) => data.active !== undefined || data.role !== undefined, {
    message: "Provide active status or role to update",
  });

type RouteProps = {
  params: Promise<{ id: string }>;
};

// PATCH /api/v1/admin/users/[id] (Admin only, FR-18)
export async function PATCH(req: NextRequest, { params }: RouteProps) {
  const auth = await requireAdmin();
  if (auth instanceof Response) {
    return auth;
  }
  const { user: currentAdmin } = auth;
  const { id: targetId } = await params;

  if (targetId === currentAdmin.id) {
    return errorResponse(
      400,
      "BAD_REQUEST",
      "You cannot change your own administrator role or active status"
    );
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

  const { active, role } = parsed.data;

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

    const effectiveRole = role ?? targetProfile.role;

    if (active === false && effectiveRole === "admin") {
      return errorResponse(400, "BAD_REQUEST", "Cannot deactivate an administrator account");
    }

    // 1. Update Supabase Auth ban status when active status changes
    if (active !== undefined) {
      const banDuration = active ? "none" : "876000h";
      const { error: authErr } = await admin.auth.admin.updateUserById(targetId, {
        ban_duration: banDuration,
      });
      if (authErr) return handleError(authErr);
    }

    // 2. Update profiles table (uses service_role since direct role/is_active updates are revoked)
    const profileUpdates: { is_active?: boolean; role?: "member" | "admin" } = {};
    if (active !== undefined) profileUpdates.is_active = active;
    if (role !== undefined) profileUpdates.role = role;

    const { error: profUpdateErr } = await admin
      .from("profiles")
      .update(profileUpdates)
      .eq("id", targetId);

    if (profUpdateErr) return handleError(profUpdateErr);

    return NextResponse.json({
      ok: true,
      active: active ?? targetProfile.is_active,
      role: effectiveRole,
    });
  } catch (err) {
    return handleError(err);
  }
}
