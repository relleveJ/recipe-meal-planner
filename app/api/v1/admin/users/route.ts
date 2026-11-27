import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

// GET /api/v1/admin/users?q=&role=&status=&page=1&perPage=10 (Admin only, FR-17, FR-18)
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof Response) {
    return auth;
  }

  const { searchParams } = req.nextUrl;
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const roleFilter = searchParams.get("role") || "all";
  const statusFilter = searchParams.get("status") || "all";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const perPage = Math.min(50, Math.max(1, parseInt(searchParams.get("perPage") || "10", 10) || 10));

  try {
    const admin = createAdminClient();

    const [
      {
        data: { users: authUsers },
        error: listErr,
      },
      { data: profileRows, error: profErr },
      { data: favoriteRows },
      { data: mealPlanRows },
      { data: emailRows },
    ] = await Promise.all([
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      admin.from("profiles").select("id, full_name, city, role, is_active, created_at"),
      admin.from("favorites").select("user_id"),
      admin.from("meal_plans").select("user_id"),
      admin.from("email_logs").select("user_id, status"),
    ]);

    if (listErr) return handleError(listErr);
    if (profErr) return handleError(profErr);

    const profileMap = new Map((profileRows ?? []).map((p) => [p.id, p]));

    const favCountMap = new Map<string, number>();
    for (const row of (favoriteRows ?? []) as Array<{ user_id: string }>) {
      favCountMap.set(row.user_id, (favCountMap.get(row.user_id) ?? 0) + 1);
    }

    const planCountMap = new Map<string, number>();
    for (const row of (mealPlanRows ?? []) as Array<{ user_id: string }>) {
      planCountMap.set(row.user_id, (planCountMap.get(row.user_id) ?? 0) + 1);
    }

    const emailCountMap = new Map<string, number>();
    for (const row of (emailRows ?? []) as Array<{ user_id: string; status: string }>) {
      if (row.status === "sent") {
        emailCountMap.set(row.user_id, (emailCountMap.get(row.user_id) ?? 0) + 1);
      }
    }

    const combined = authUsers.map((u) => {
      const p = profileMap.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "",
        fullName: p?.full_name ?? "",
        city: p?.city ?? null,
        role: (p?.role === "admin" ? "admin" : "member") as "admin" | "member",
        isActive: p?.is_active ?? true,
        createdAt: p?.created_at ?? u.created_at,
        bannedUntil: u.banned_until ?? null,
        activity: {
          favorites: favCountMap.get(u.id) ?? 0,
          mealPlans: planCountMap.get(u.id) ?? 0,
          emailsSent: emailCountMap.get(u.id) ?? 0,
        },
      };
    });

    // Sort newest registrations first
    combined.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const filtered = combined.filter((u) => {
      if (roleFilter === "admin" || roleFilter === "member") {
        if (u.role !== roleFilter) return false;
      }
      if (statusFilter === "active" && !u.isActive) return false;
      if (statusFilter === "deactivated" && u.isActive) return false;

      if (q) {
        const haystack = `${u.fullName} ${u.email} ${u.city ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(page, totalPages);
    const pagedUsers = filtered.slice((safePage - 1) * perPage, safePage * perPage);

    return NextResponse.json({
      users: pagedUsers,
      currentAdminId: auth.user.id,
      page: safePage,
      perPage,
      total,
      totalAccounts: combined.length,
    });
  } catch (err) {
    return handleError(err);
  }
}
