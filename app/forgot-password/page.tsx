"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowLeft, Info, Mail, ArrowRight, AlertCircle } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

// FR-01: request a reset link. The same message is shown whether or not the email exists (NFR-07).
function ForgotPasswordCard() {
  const searchParams = useSearchParams();
  const authError = searchParams.get("auth_error") ?? "";
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setLoading(true);
    setMessage("");

    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();

      if (json.fallback) {
        const { error } = await createClient().auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        setLoading(false);
        return setMessage(
          error?.status === 429
            ? "Too many requests. Please wait a few minutes and try again."
            : "If that email is registered, a reset link has been sent. The link works once and expires in 1 hour.",
        );
      }

      setLoading(false);
      setMessage(
        json.message ||
          "If that email is registered, a reset link has been sent. The link works once and expires in 1 hour.",
      );
    } catch {
      setLoading(false);
      setMessage(
        "If that email is registered, a reset link has been sent. The link works once and expires in 1 hour.",
      );
    }
  }

  return (
      <Card className="w-full rounded-2xl border-border/80 shadow-lg bg-card/95 backdrop-blur-xs">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-2xl font-bold tracking-tight">Forgot password</CardTitle>
          <CardDescription className="text-xs">
            Enter your email and we&apos;ll send a single-use reset link.
          </CardDescription>
        </CardHeader>

        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            {authError && !message && (
              <div
                className="flex items-start gap-2 rounded-lg p-3 text-xs bg-destructive/10 text-destructive border border-destructive/20 animate-in fade-in duration-200"
                role="alert"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="forgot-email" className="text-xs font-semibold">
                Email address
              </Label>
              <div className="relative">
                <Mail className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  id="forgot-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  className="pl-9 h-10"
                />
              </div>
            </div>

            {message && (
              <div
                className="flex items-start gap-2 rounded-lg p-3 text-xs bg-primary/10 text-primary border border-primary/20 animate-in fade-in duration-200"
                role="status"
              >
                <Info className="size-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-4 border-t pt-5 mt-2">
            <Button type="submit" disabled={loading} size="lg" className="group w-full gap-2 font-semibold h-10">
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Sending reset link...</span>
                </>
              ) : (
                <>
                  <span>Send reset link</span>
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 underline underline-offset-4 text-primary font-semibold hover:text-primary/80"
              >
                <ArrowLeft className="size-3" />
                <span>Back to sign in</span>
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
  );
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      badgeText="Account Recovery"
      headline="Recover access to"
      accentText="your meal planner."
      subtitle="We'll send a secure, single-use reset link valid for 1 hour directly to your registered email address."
    >
      <Suspense>
        <ForgotPasswordCard />
      </Suspense>
    </AuthShell>
  );
}
