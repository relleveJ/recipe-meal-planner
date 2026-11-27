import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

// GET /api/v1/admin/reports?days=14 (Admin only, FR-20)
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof Response) {
    return auth;
  }

  const rawDays = parseInt(req.nextUrl.searchParams.get("days") || "14", 10);
  const days = Number.isFinite(rawDays) ? Math.min(90, Math.max(1, rawDays)) : 14;

  try {
    const admin = createAdminClient();

    const [
      { count: usersCount },
      { count: favoritesCount },
      { count: plansCount },
      { count: emailsSentCount },
      { data: apiCallsRows },
      { data: dailyReport, error: rpcError },
    ] = await Promise.all([
      admin.from("profiles").select("id", { count: "exact", head: true }),
      admin.from("favorites").select("id", { count: "exact", head: true }),
      admin.from("meal_plans").select("id", { count: "exact", head: true }),
      admin.from("email_logs").select("id", { count: "exact", head: true }).eq("status", "sent"),
      admin.from("api_call_log").select("provider, calls"),
      admin.rpc("admin_daily_report", { p_days: days }),
    ]);

    if (rpcError) return handleError(rpcError);

    const providerTotals = new Map<string, number>();
    let totalApiCalls = 0;

    for (const row of (apiCallsRows ?? []) as Array<{ provider: string; calls: number }>) {
      const count = row.calls || 0;
      totalApiCalls += count;
      providerTotals.set(row.provider, (providerTotals.get(row.provider) ?? 0) + count);
    }

    const apiByProvider = Array.from(providerTotals.entries())
      .map(([provider, calls]) => ({ provider, calls }))
      .sort((a, b) => b.calls - a.calls);

    return NextResponse.json({
      days,
      totals: {
        users: usersCount ?? 0,
        savedRecipes: favoritesCount ?? 0,
        mealPlans: plansCount ?? 0,
        emailsSent: emailsSentCount ?? 0,
        apiCalls: totalApiCalls,
      },
      apiByProvider,
      daily: dailyReport ?? [],
    });
  } catch (err) {
    return handleError(err);
  }
}
