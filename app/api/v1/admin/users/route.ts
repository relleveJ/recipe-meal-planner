import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

// GET /api/v1/admin/users (Admin only, FR-26)
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof Response) {
    return auth;
  }

  const { searchParams } = req.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const perPage = Math.min(50, Math.max(1, parseInt(searchParams.get("perPage") || "20", 10) || 20));

  try {
    const admin = createAdminClient();

    const {
      data: { users: authUsers },
      error: listErr,
    } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });

    if (listErr) return handleError(listErr);

    const userIds = authUsers.map((u) => u.id);

    const { data: profileRows, error: profErr } = await admin
      .from("profiles")
      .select("id, full_name, city, role, is_active, created_at")
      .in("id", userIds);

    if (profErr) return handleError(profErr);

    const profileMap = new Map((profileRows ?? []).map((p) => [p.id, p]));

    const users = authUsers.map((u) => {
      const p = profileMap.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "",
        fullName: p?.full_name ?? "",
        city: p?.city ?? null,
        role: p?.role ?? "member",
        isActive: p?.is_active ?? true,
        createdAt: p?.created_at ?? u.created_at,
        bannedUntil: u.banned_until ?? null,
      };
    });

    // Also get total profiles count for pagination
    const { count: totalProfiles } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true });

    return NextResponse.json({
      users,
      page,
      perPage,
      total: totalProfiles ?? users.length,
    });
  } catch (err) {
    return handleError(err);
  }
}
