"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

// FR-03: request a reset link. The same message is shown whether or not the email exists (NFR-05).
export default function ForgotPasswordPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setLoading(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    setMessage(
      error?.status === 429
        ? "Too many requests. Please wait a few minutes and try again."
        : "If that email is registered, a reset link has been sent. The link works once and expires in 1 hour.",
    );
  }

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="text-2xl font-semibold">Forgot password</h1>
      <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
        <input name="email" type="email" placeholder="Email" required className="rounded border p-2" />
        <button disabled={loading} className="rounded bg-black p-2 text-white disabled:opacity-50">
          {loading ? "Sending..." : "Send reset link"}
        </button>
        {message && <p className="text-sm">{message}</p>}
      </form>
      <p className="mt-4 text-sm">
        <Link href="/login" className="underline">Back to sign in</Link>
      </p>
    </main>
  );
}