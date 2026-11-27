import { NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";

// GET /api/v1/emails/logs (Member, FR-24)
export async function GET() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view email history");
  }
  if (auth instanceof Response) return auth;
  const { supabase } = auth;

  try {
    const { data: logs, error } = await supabase
      .from("email_logs")
      .select("id, recipient, subject, kind, week_start, status, error, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) return handleError(error);

    return NextResponse.json({ logs: logs ?? [] });
  } catch (e) {
    return handleError(e);
  }
}
