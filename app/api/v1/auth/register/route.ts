import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/site-url";
import { buildConfirmSignupEmail } from "@/lib/email/auth-email";
import { sendEmail } from "@/lib/services/gmail";

const registerSchema = z.object({
  fullName: z.string().trim().min(1, "Please enter your full name.").max(100),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  consent: z.literal(true, { error: "Please accept the privacy notice to continue." }),
});

// POST /api/v1/auth/register — creates user, generates confirmation link pointed to live URL, sends modern HTML email via Gmail SMTP.
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid request body.");
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input.");
  }

  // If Gmail SMTP or Service Role isn't configured, let the client fall back cleanly to Supabase client signUp.
  const hasGmail = Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
  const hasAdminKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!hasGmail || !hasAdminKey) {
    return NextResponse.json({ fallback: true });
  }

  const { fullName, email, password } = parsed.data;
  const siteUrl = getSiteUrl(req);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "signup",
      email,
      password,
      options: {
        data: { full_name: fullName, consent: "true" },
        redirectTo: `${siteUrl}/auth/callback?next=/dashboard`,
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already") || error.code === "email_exists") {
        return errorResponse(
          409,
          "BAD_REQUEST",
          "An account with this email already exists. Please sign in or reset your password.",
        );
      }
      return errorResponse(400, "BAD_REQUEST", error.message);
    }

    const hashedToken = data.properties?.hashed_token;
    if (!hashedToken) {
      return errorResponse(500, "INTERNAL", "Could not generate email confirmation link.");
    }

    const confirmUrl = `${siteUrl}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=signup&next=/dashboard`;
    const { subject, html } = buildConfirmSignupEmail({ fullName, confirmUrl });
    const emailRes = await sendEmail({ to: email, subject, html });

    if (!emailRes.ok) {
      // Remove the brand-new unverified user so they aren't blocked from trying again.
      if (data.user?.id && !data.user.email_confirmed_at) {
        await admin.auth.admin.deleteUser(data.user.id).catch(() => undefined);
      }
      return errorResponse(
        502,
        "BAD_GATEWAY",
        "We could not send your confirmation email right now. Please try again shortly.",
      );
    }

    return NextResponse.json({
      ok: true,
      message:
        "Account created! Check your inbox for the verification email and click Confirm Email Address.",
    });
  } catch (err) {
    return handleError(err);
  }
}
