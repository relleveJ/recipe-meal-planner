"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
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
import { KeyRound, Loader2, ArrowLeft, Info } from "lucide-react";

// FR-03: request a reset link. The same message is shown whether or not the email exists (NFR-05).
export default function ForgotPasswordPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setLoading(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    setMessage(
      error?.status === 429
        ? "Too many requests. Please wait a few minutes and try again."
        : "If that email is registered, a reset link has been sent. The link works once and expires in 1 hour."
    );
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md items-center justify-center p-4">
      <Card className="w-full shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold flex items-center gap-2">
            <KeyRound className="size-6 text-primary" />
            <span>Forgot password</span>
          </CardTitle>
          <CardDescription>
            Enter your email and we&apos;ll send a single-use password reset link.
          </CardDescription>
        </CardHeader>
        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email">Email address</Label>
              <Input
                id="forgot-email"
                name="email"
                type="email"
                placeholder="you@example.com"
                required
                autoComplete="email"
              />
            </div>

            {message && (
              <div
                className="flex items-start gap-2 rounded-lg p-3 text-sm bg-primary/10 text-primary border border-primary/20"
                role="status"
              >
                <Info className="size-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-4 border-t pt-4">
            <Button type="submit" disabled={loading} className="w-full gap-2">
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Sending reset link...</span>
                </>
              ) : (
                <span>Send reset link</span>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 underline underline-offset-4 text-foreground font-medium"
              >
                <ArrowLeft className="size-3" />
                <span>Back to sign in</span>
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </main>
  );
}
