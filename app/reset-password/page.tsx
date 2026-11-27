"use client";

import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
import {
  Loader2,
  AlertCircle,
  ArrowLeft,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";

// FR-01: the reset link in the email opens this page with a temporary session.
function ResetPasswordCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const authError = searchParams.get("auth_error") ?? "";
  const code = searchParams.get("code");
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function initSession() {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
          setReady(true);
          router.replace("/reset-password");
          return;
        }
      }
      const { data } = await supabase.auth.getSession();
      if (data.session) setReady(true);
    }

    initSession();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, [code, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    const confirm = String(form.get("confirm"));

    if (password.length < 8) {
      return setMessage("Password must be at least 8 characters.");
    }
    if (password !== confirm) {
      return setMessage("The passwords do not match.");
    }

    setLoading(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setLoading(false);
      return setMessage(error.message);
    }
    await supabase.auth.signOut();
    toast.success("Password updated! Please sign in with your new password.");
    router.push("/login");
  }

  return (
      <Card className="w-full rounded-2xl border-border/80 shadow-lg bg-card/95 backdrop-blur-xs">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-2xl font-bold tracking-tight">Set new password</CardTitle>
          <CardDescription className="text-xs">
            Choose a new secure password (minimum 8 characters).
          </CardDescription>
        </CardHeader>

        {!ready ? (
          <CardContent className="space-y-4 pt-2">
            <div className="flex items-start gap-2.5 rounded-lg p-3.5 text-xs bg-muted/60 text-muted-foreground border">
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-500" />
              <span className="leading-relaxed">
                {authError ||
                  "Please open this page from the link in your reset email. If the link has expired or already been used, request a new one on the Forgot password page."}
              </span>
            </div>
            <div className="pt-1">
              <Link href="/forgot-password">
                <Button variant="outline" className="w-full gap-2 h-10">
                  <ArrowLeft className="size-4" />
                  <span>Request new reset link</span>
                </Button>
              </Link>
            </div>
          </CardContent>
        ) : (
          <form onSubmit={onSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-password" className="text-xs font-semibold">
                  New password (8+ characters)
                </Label>
                <div className="relative">
                  <Lock className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    id="reset-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="pl-9 pr-10 h-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reset-confirm" className="text-xs font-semibold">
                  Confirm new password
                </Label>
                <div className="relative">
                  <Lock className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    id="reset-confirm"
                    name="confirm"
                    type={showPassword ? "text" : "password"}
                    placeholder="Repeat new password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="pl-9 h-10"
                  />
                </div>
              </div>

              {message && (
                <div
                  className="flex items-start gap-2 rounded-lg p-3 text-xs bg-destructive/10 text-destructive border border-destructive/20 animate-in fade-in duration-200"
                  role="alert"
                >
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span>{message}</span>
                </div>
              )}
            </CardContent>

            <CardFooter className="flex flex-col gap-4 border-t pt-5 mt-2">
              <Button type="submit" disabled={loading} size="lg" className="group w-full gap-2 font-semibold h-10">
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Saving password...</span>
                  </>
                ) : (
                  <>
                    <span>Save new password</span>
                    <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        )}
      </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      badgeText="Security Update"
      headline="Choose a fresh"
      accentText="password for your account."
      subtitle="Use at least 8 characters to keep your saved meal plans, pantry items, and nutrition history secure."
    >
      <Suspense>
        <ResetPasswordCard />
      </Suspense>
    </AuthShell>
  );
}
