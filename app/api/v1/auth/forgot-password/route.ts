import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/site-url";
import { buildResetPasswordEmail } from "@/lib/email/auth-email";
import { sendEmail } from "@/lib/services/gmail";

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

const GENERIC_SUCCESS_MESSAGE =
  "If that email is registered, a reset link has been sent. The link works once and expires in 1 hour.";

// POST /api/v1/auth/forgot-password — generates a single-use recovery link pointed to the live site and sends modern HTML email via Gmail SMTP.
// Preserves NFR-07 by returning the exact same message whether the email exists or not.
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid request body.");
  }

  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid email.");
  }

  const hasGmail = Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
  const hasAdminKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!hasGmail || !hasAdminKey) {
    return NextResponse.json({ fallback: true });
  }

  const { email } = parsed.data;
  const siteUrl = getSiteUrl(req);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: {
        redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
      },
    });

    if (error || !data?.properties?.hashed_token) {
      // Never disclose whether the email exists (NFR-07).
      return NextResponse.json({ ok: true, message: GENERIC_SUCCESS_MESSAGE });
    }

    const resetUrl = `${siteUrl}/auth/callback?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery&next=/reset-password`;
    const { subject, html } = buildResetPasswordEmail({ resetUrl });
    const emailRes = await sendEmail({ to: email, subject, html });

    if (!emailRes.ok) {
      console.error("[forgot-password] Gmail SMTP send failed:", emailRes.error);
    }

    return NextResponse.json({ ok: true, message: GENERIC_SUCCESS_MESSAGE });
  } catch (err) {
    return handleError(err);
  }
}
