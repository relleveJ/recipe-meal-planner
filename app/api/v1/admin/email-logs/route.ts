import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

// GET /api/v1/admin/email-logs (Admin only, FR-26)
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof Response) {
    return auth;
  }

  const { searchParams } = req.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(searchParams.get("perPage") || "50", 10) || 50));
  const statusFilter = searchParams.get("status");

  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  try {
    const admin = createAdminClient();

    let query = admin
      .from("email_logs")
      .select("id, user_id, recipient, subject, kind, week_start, status, error, created_at", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (statusFilter === "sent" || statusFilter === "failed") {
      query = query.eq("status", statusFilter);
    }

    const { data: logs, count, error } = await query;
    if (error) return handleError(error);

    return NextResponse.json({
      logs: logs ?? [],
      page,
      perPage,
      total: count ?? 0,
    });
  } catch (err) {
    return handleError(err);
  }
}
