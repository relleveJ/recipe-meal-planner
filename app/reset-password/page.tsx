"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { LockKeyhole, Loader2, AlertCircle, ArrowLeft } from "lucide-react";

// FR-03: the reset link in the email opens this page with a temporary session.
export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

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
    router.push("/login");
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md items-center justify-center p-4">
      <Card className="w-full shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold flex items-center gap-2">
            <LockKeyhole className="size-6 text-primary" />
            <span>Set new password</span>
          </CardTitle>
          <CardDescription>
            Choose a new secure password for your account (minimum 8 characters).
          </CardDescription>
        </CardHeader>

        {!ready ? (
          <CardContent className="space-y-4 pt-2">
            <div className="flex items-start gap-2 rounded-lg p-3 text-sm bg-muted text-muted-foreground border">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>
                Please open this page from the link in your reset email (in the same browser). If the
                link has expired, request a new one on the Forgot password page.
              </span>
            </div>
            <div className="pt-2">
              <Link href="/forgot-password">
                <Button variant="outline" className="w-full gap-2">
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
                <Label htmlFor="reset-password">New password (8+ characters)</Label>
                <Input
                  id="reset-password"
                  name="password"
                  type="password"
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reset-confirm">Confirm new password</Label>
                <Input
                  id="reset-confirm"
                  name="confirm"
                  type="password"
                  placeholder="Repeat new password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </div>

              {message && (
                <div
                  className="flex items-start gap-2 rounded-lg p-3 text-sm bg-destructive/10 text-destructive border border-destructive/20"
                  role="alert"
                >
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span>{message}</span>
                </div>
              )}
            </CardContent>
            <CardFooter className="flex flex-col gap-4 border-t pt-4">
              <Button type="submit" disabled={loading} className="w-full gap-2">
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Saving password...</span>
                  </>
                ) : (
                  <span>Set new password</span>
                )}
              </Button>
            </CardFooter>
          </form>
        )}
      </Card>
    </main>
  );
}
