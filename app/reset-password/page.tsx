"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

// FR-03: the reset link in the email opens this page with a temporary session.
// Open the link in the same browser that requested it.
export default function ResetPasswordPage() {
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
    if (password.length < 8) return setMessage("Password must be at least 8 characters.");
    if (password !== String(form.get("confirm"))) return setMessage("The passwords do not match.");

    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setLoading(false);
      return setMessage(error.message);
    }
    await supabase.auth.signOut();
    window.location.assign("/login");
  }

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="text-2xl font-semibold">Reset password</h1>
      {!ready ? (
        <p className="mt-4 text-sm">
          Open this page from the link in your reset email (in the same browser). If the link has
          expired, request a new one on the Forgot password page.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
          <input name="password" type="password" placeholder="New password (8+ characters)" required minLength={8} className="rounded border p-2" />
          <input name="confirm" type="password" placeholder="Confirm new password" required minLength={8} className="rounded border p-2" />
          <button disabled={loading} className="rounded bg-black p-2 text-white disabled:opacity-50">
            {loading ? "Saving..." : "Set new password"}
          </button>
          {message && <p className="text-sm">{message}</p>}
        </form>
      )}
    </main>
  );
}