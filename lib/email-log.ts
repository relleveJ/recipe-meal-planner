import { createAdminClient } from "@/lib/supabase/admin";

export type LogEmailParams = {
  userId: string;
  recipient: string;
  subject: string;
  kind: "plan" | "weekly";
  weekStart: string;
  status: "sent" | "failed";
  error?: string | null;
};

/**
 * Logs an email attempt to the email_logs table using the service role admin client.
 * Never throws — failures are logged to stderr without interrupting caller execution.
 */
export async function logEmail(params: LogEmailParams): Promise<void> {
  try {
    const admin = createAdminClient();
    const truncatedError = params.error ? params.error.slice(0, 300) : null;

    const { error: insertErr } = await admin.from("email_logs").insert({
      user_id: params.userId,
      recipient: params.recipient,
      subject: params.subject,
      kind: params.kind,
      week_start: params.weekStart,
      status: params.status,
      error: truncatedError,
    });

    if (insertErr) {
      console.error("[logEmail] Failed to insert log:", insertErr.message);
    }
  } catch (err) {
    console.error("[logEmail] Unexpected error logging email:", err);
  }
}
