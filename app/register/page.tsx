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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";

// FR-01: register with full name, email, password (8+ characters) and privacy consent.
export default function RegisterPage() {
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [privacyDialogOpen, setPrivacyDialogOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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

    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, consent: true }),
      });
      const json = await res.json();

      if (json.fallback) {
        const { error } = await createClient().auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, consent: "true" },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          },
        });
        setLoading(false);
        if (error) {
          return setMessage({ type: "error", text: error.message });
        }
        toast.success("Verification email sent! Please check your inbox.");
        return setMessage({
          type: "success",
          text: "Account created! Check your email and click the confirmation link to activate your account.",
        });
      }

      setLoading(false);
      if (!res.ok) {
        return setMessage({
          type: "error",
          text: json.error?.message || "Could not create account. Please try again.",
        });
      }

      toast.success("Verification email sent! Please check your inbox.");
      setMessage({
        type: "success",
        text:
          json.message ||
          "Account created! Check your email and click the confirmation link to activate your account.",
      });
    } catch {
      setLoading(false);
      setMessage({ type: "error", text: "Network error while registering. Please try again." });
    }
  }

  return (
    <AuthShell
      badgeText="Start Planning Free"
      headline="Build healthier weekly habits"
      accentText="in just a few minutes."
      subtitle="Create your free account to save favorite recipes, manage your pantry, and get automated Sunday meal plan emails."
    >
      <Card className="w-full rounded-2xl border-border/80 shadow-lg bg-card/95 backdrop-blur-xs">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-2xl font-bold tracking-tight">Create an account</CardTitle>
          <CardDescription className="text-xs">
            Enter your details below to start planning your meals.
          </CardDescription>
        </CardHeader>

        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="register-full-name" className="text-xs font-semibold">
                Full name <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <User className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  id="register-full-name"
                  name="full_name"
                  type="text"
                  placeholder="Maria Santos"
                  required
                  maxLength={100}
                  className="pl-9 h-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="register-email" className="text-xs font-semibold">
                Email address <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Mail className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  id="register-email"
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
              <Label htmlFor="register-password" className="text-xs font-semibold">
                Password <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Lock className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  id="register-password"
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
              <p className="text-[11px] text-muted-foreground">Must be at least 8 characters long.</p>
            </div>

            <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
              <div className="flex items-start gap-2.5">
                <Checkbox
                  id="register-consent"
                  checked={consentChecked}
                  onCheckedChange={(checked) => {
                    const isChecked = checked === true;
                    setConsentChecked(isChecked);
                    if (isChecked) {
                      setPrivacyDialogOpen(true);
                    }
                  }}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="register-consent"
                  className="text-xs text-muted-foreground leading-snug cursor-pointer font-normal"
                >
                  I agree to the processing of my personal data under the Data Privacy Act of 2012
                  (Republic Act No. 10173).
                </Label>
              </div>
              <div className="pl-6">
                <button
                  type="button"
                  onClick={() => setPrivacyDialogOpen(true)}
                  className="text-[11px] font-medium text-primary hover:underline underline-offset-4 cursor-pointer"
                >
                  Read Data Privacy Notice
                </button>
              </div>
            </div>

            {message && (
              <div
                className={`flex items-start gap-2 rounded-lg p-3 text-xs animate-in fade-in duration-200 ${
                  message.type === "success"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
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

          <CardFooter className="flex flex-col gap-4 border-t pt-5 mt-2">
            <Button type="submit" disabled={loading} size="lg" className="group w-full gap-2 font-semibold h-10">
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/login"
                className="underline underline-offset-4 text-primary font-semibold hover:text-primary/80"
              >
                Sign in
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>

      {/* Data Privacy Act Notification Pop-up */}
      <Dialog open={privacyDialogOpen} onOpenChange={setPrivacyDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary shrink-0" />
              Data Privacy Notice (RA 10173)
            </DialogTitle>
            <DialogDescription className="text-xs">
              How Recipe &amp; Meal Planner collects, uses, and protects your information under the
              Data Privacy Act of 2012.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
            <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
              <p className="font-semibold text-foreground">1. Information We Collect</p>
              <p>
                We store your full name, email address, city (optional for weather meal
                suggestions), saved recipes, pantry inventory, meal plans, and grocery checklists.
              </p>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
              <p className="font-semibold text-foreground">2. Purpose &amp; Security</p>
              <p>
                Your information is used strictly to personalize meal planning, grocery consolidation,
                and optional weekly email summaries you opt into. We never sell or share your
                personal data with third-party advertisers.
              </p>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
              <p className="font-semibold text-foreground">3. Your Privacy Rights</p>
              <p>
                You may update your profile details, turn off weekly emails, or permanently delete
                your account and all associated data anytime in Profile Settings.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConsentChecked(false);
                setPrivacyDialogOpen(false);
                toast.info("Data privacy consent declined.");
              }}
            >
              Decline
            </Button>
            <Button
              type="button"
              onClick={() => {
                setConsentChecked(true);
                setPrivacyDialogOpen(false);
                toast.success("Data Privacy Notice accepted.");
              }}
            >
              I Understand &amp; Agree
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AuthShell>
  );
}
