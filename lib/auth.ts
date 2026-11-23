import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/api";
import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export type UserRole = "member" | "admin";

export type AuthSuccess = {
  user: User;
  supabase: SupabaseClient;
  role: UserRole;
  is_active: boolean;
};

/**
 * Checks the session and returns the authenticated user, supabase client, role, and active status.
 * Returns null when there is no valid session (401 UNAUTHORIZED).
 * When is_active is false, the returned object is also an instance of NextResponse with status 403 FORBIDDEN
 * ("Your account is deactivated."), so returning it from a route handler directly returns 403.
 */
export async function requireUser(): Promise<AuthSuccess | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  const role: UserRole = profile?.role === "admin" ? "admin" : "member";
  const is_active = profile?.is_active ?? true;

  if (!is_active) {
    const res = errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
    return Object.assign(res, {
      user,
      supabase,
      role,
      is_active: false,
    });
  }

  return {
    user,
    supabase,
    role,
    is_active: true,
  };
}

/**
 * Checks the session and ensures the user has the 'admin' role.
 * Returns 401 UNAUTHORIZED if not signed in, or 403 FORBIDDEN if not an active admin.
 */
export async function requireAdmin(): Promise<AuthSuccess | NextResponse> {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in");
  }
  if (!auth.is_active || (auth as unknown) instanceof Response) {
    return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
  }
  if (auth.role !== "admin") {
    return errorResponse(403, "FORBIDDEN", "Forbidden");
  }
  return auth;
}
