import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site-url";

const ALLOWED_OTP_TYPES = new Set<string>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function sanitizeNextPath(rawNext: string | null, fallback: string): string {
  if (!rawNext) return fallback;
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) return fallback;
  return rawNext;
}

function formatAuthError(errorCode: string | null, errorDesc: string | null, typeHint: string | null): {
  targetPath: string;
  message: string;
} {
  const isRecovery = typeHint === "recovery" || (errorDesc ?? "").toLowerCase().includes("recovery");
  const targetPath = isRecovery ? "/forgot-password" : "/login";

  if (errorCode === "otp_expired") {
    return {
      targetPath,
      message: isRecovery
        ? "This password reset link is invalid or has expired. Please request a new reset link."
        : "This confirmation link is invalid or has expired. Please sign in or register again.",
    };
  }

  return {
    targetPath,
    message:
      errorDesc ||
      "Authentication link could not be verified. Please request a new link and try again.",
  };
}

/**
 * Handles all Supabase email verification and password recovery callbacks cleanly:
 * - ?token_hash=...&type=signup|recovery (from Gmail SMTP links / custom Supabase templates)
 * - ?code=... (from PKCE redirect links)
 * - ?error=...&error_code=... (expired/invalid link feedback)
 */
export async function GET(req: NextRequest) {
  const siteUrl = getSiteUrl(req);
  const { searchParams } = req.nextUrl;

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const errParam = searchParams.get("error");
  const errCode = searchParams.get("error_code");
  const errDesc = searchParams.get("error_description");
  const requestedNext = searchParams.get("next");

  if (errParam || errCode) {
    const typeHint = requestedNext === "/reset-password" ? "recovery" : rawType;
    const { targetPath, message } = formatAuthError(errCode, errDesc, typeHint);
    const redirectUrl = new URL(targetPath, siteUrl);
    redirectUrl.searchParams.set("auth_error", message);
    return NextResponse.redirect(redirectUrl);
  }

  const supabase = await createClient();

  if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType)) {
    const { error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });

    if (error) {
      const { targetPath, message } = formatAuthError(
        (error as { code?: string }).code ?? null,
        error.message,
        rawType,
      );
      const redirectUrl = new URL(targetPath, siteUrl);
      redirectUrl.searchParams.set("auth_error", message);
      return NextResponse.redirect(redirectUrl);
    }

    const defaultNext = rawType === "recovery" ? "/reset-password" : "/dashboard";
    const safeNext = sanitizeNextPath(requestedNext, defaultNext);
    const redirectUrl = new URL(safeNext, siteUrl);
    if (rawType === "signup") {
      redirectUrl.searchParams.set("verified", "1");
    }
    return NextResponse.redirect(redirectUrl);
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const { targetPath, message } = formatAuthError(
        (error as { code?: string }).code ?? null,
        "This link has expired or was opened in a different browser. Please request a new link.",
        requestedNext === "/reset-password" ? "recovery" : rawType,
      );
      const redirectUrl = new URL(targetPath, siteUrl);
      redirectUrl.searchParams.set("auth_error", message);
      return NextResponse.redirect(redirectUrl);
    }

    const safeNext = sanitizeNextPath(requestedNext, "/dashboard");
    const redirectUrl = new URL(safeNext, siteUrl);
    if (safeNext === "/dashboard") {
      redirectUrl.searchParams.set("verified", "1");
    }
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.redirect(new URL("/login", siteUrl));
}
