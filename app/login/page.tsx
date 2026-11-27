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
import { Loader2, AlertCircle, Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  if (rawNext.startsWith("/login") || rawNext.startsWith("/register")) {
    return "/dashboard";
  }
  return rawNext;
}

// FR-01: sign in with email and password.
function LoginFormCard() {
  const searchParams = useSearchParams();
  const authError = searchParams.get("auth_error") ?? "";
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const displayedMessage = message || authError;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    setLoading(true);
    setMessage("");
    try {
      const { error } = await createClient().auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setLoading(false);
        if (
          (error as { code?: string }).code === "user_banned" ||
          error.message.toLowerCase().includes("banned")
        ) {
          return setMessage("This account is deactivated. Please contact the admin.");
        }
        return setMessage(error.message);
      }

      const target = new URL(nextPath, window.location.origin);
      target.searchParams.set("signed_in", "1");
      // Hard navigation ensures cookies are sent cleanly and bypasses any stale signed-out router prefetch cache.
      window.location.assign(target.pathname + target.search);
    } catch {
      setLoading(false);
      setMessage("Unable to sign in right now. Please check your connection and try again.");
    }
  }

  return (
      <Card className="w-full rounded-2xl border-border/80 shadow-lg bg-card/95 backdrop-blur-xs">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-2xl font-bold tracking-tight">Sign in</CardTitle>
          <CardDescription className="text-xs">
            Enter your email and password to access your account.
          </CardDescription>
        </CardHeader>

        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="text-xs font-semibold">
                Email address
              </Label>
              <div className="relative">
                <Mail className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  className="pl-9 h-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password" className="text-xs font-semibold">
                  Password
                </Label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-primary hover:underline underline-offset-4 font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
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

            {displayedMessage && (
              <div
                className="flex items-start gap-2 rounded-lg p-3 text-xs bg-destructive/10 text-destructive border border-destructive/20 animate-in fade-in duration-200"
                role="alert"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{displayedMessage}</span>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-4 border-t pt-5 mt-2">
            <Button type="submit" disabled={loading} size="lg" className="group w-full gap-2 font-semibold h-10">
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href="/register"
                className="underline underline-offset-4 text-primary font-semibold hover:text-primary/80"
              >
                Create an account
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      badgeText="Welcome Back"
      headline="Pick up right where"
      accentText="your kitchen plan left off."
      subtitle="Sign in to view today's scheduled meals, check off your grocery list, and track your nutrition targets."
    >
      <Suspense>
        <LoginFormCard />
      </Suspense>
    </AuthShell>
  );
}
