import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

// GET /api/v1/admin/reports (Admin only, FR-25)
export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof Response) {
    return auth;
  }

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
      admin.from("api_call_log").select("calls"),
      admin.rpc("admin_daily_report", { p_days: 14 }),
    ]);

    if (rpcError) return handleError(rpcError);

    const totalApiCalls = (apiCallsRows ?? []).reduce(
      (acc: number, r: { calls: number }) => acc + (r.calls || 0),
      0
    );

    return NextResponse.json({
      totals: {
        users: usersCount ?? 0,
        savedRecipes: favoritesCount ?? 0,
        mealPlans: plansCount ?? 0,
        emailsSent: emailsSentCount ?? 0,
        apiCalls: totalApiCalls,
      },
      daily: dailyReport ?? [],
    });
  } catch (err) {
    return handleError(err);
  }
}
