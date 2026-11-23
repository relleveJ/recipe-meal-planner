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
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, UserPlus, CheckCircle2, AlertCircle } from "lucide-react";

// FR-01: register with full name, email, password (8+ characters) and privacy consent.
export default function RegisterPage() {
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const fullName = String(form.get("full_name")).trim();

    if (!fullName) {
      return setMessage({ type: "error", text: "Please enter your full name." });
    }
    if (password.length < 8) {
      return setMessage({ type: "error", text: "Password must be at least 8 characters." });
    }
    if (!consentChecked) {
      return setMessage({
        type: "error",
        text: "Please accept the privacy notice to continue.",
      });
    }

    setLoading(true);
    setMessage(null);
    const { error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, consent: "true" },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    setLoading(false);

    if (error) {
      setMessage({ type: "error", text: error.message });
    } else {
      setMessage({
        type: "success",
        text: "Account created! Check your email and click the confirmation link, then sign in.",
      });
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md items-center justify-center p-4">
      <Card className="w-full shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold flex items-center gap-2">
            <UserPlus className="size-6 text-primary" />
            <span>Create an account</span>
          </CardTitle>
          <CardDescription>
            Enter your details below to start planning your meals and tracking nutrition.
          </CardDescription>
        </CardHeader>
        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="register-full-name">
                Full name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="register-full-name"
                name="full_name"
                type="text"
                placeholder="Maria Santos"
                required
                maxLength={100}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="register-email">
                Email address <span className="text-destructive">*</span>
              </Label>
              <Input
                id="register-email"
                name="email"
                type="email"
                placeholder="you@example.com"
                required
                autoComplete="email"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="register-password">
                Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="register-password"
                name="password"
                type="password"
                placeholder="At least 8 characters"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>

            <div className="flex items-start gap-2.5 pt-1">
              <Checkbox
                id="register-consent"
                checked={consentChecked}
                onCheckedChange={(checked) => setConsentChecked(checked === true)}
              />
              <Label
                htmlFor="register-consent"
                className="text-xs text-muted-foreground leading-snug cursor-pointer font-normal"
              >
                I agree to the processing of my personal data under the Data Privacy Act of 2012
                (Republic Act No. 10173).
              </Label>
            </div>

            {message && (
              <div
                className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
                  message.type === "success"
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "bg-destructive/10 text-destructive border border-destructive/20"
                }`}
                role="alert"
              >
                {message.type === "success" ? (
                  <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                )}
                <span>{message.text}</span>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-4 border-t pt-4">
            <Button type="submit" disabled={loading} className="w-full gap-2">
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                <span>Register</span>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="underline underline-offset-4 text-foreground font-medium">
                Sign in
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </main>
  );
}
