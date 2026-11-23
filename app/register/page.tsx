"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

// FR-01: register with full name, email, password (8+ characters) and privacy consent.
export default function RegisterPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const fullName = String(form.get("full_name"));

    if (password.length < 8) return setMessage("Password must be at least 8 characters.");
    if (!form.get("consent")) return setMessage("Please accept the privacy notice to continue.");

    setLoading(true);
    const { error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, consent: "true" },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    setLoading(false);
    setMessage(
      error
        ? error.message
        : "Account created. Check your email and click the confirmation link, then sign in.",
    );
  }

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="text-2xl font-semibold">Register</h1>
      <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
        <input name="full_name" placeholder="Full name" required className="rounded border p-2" />
        <input name="email" type="email" placeholder="Email" required className="rounded border p-2" />
        <input
          name="password"
          type="password"
          placeholder="Password (8+ characters)"
          required
          minLength={8}
          className="rounded border p-2"
        />
        <label className="flex items-center gap-2 text-sm">
          <input name="consent" type="checkbox" /> I agree to the privacy notice (RA 10173).
        </label>
        <button disabled={loading} className="rounded bg-black p-2 text-white disabled:opacity-50">
          {loading ? "Creating..." : "Create account"}
        </button>
        {message && <p className="text-sm">{message}</p>}
      </form>
      <p className="mt-4 text-sm">
        Already have an account? <Link href="/login" className="underline">Sign in</Link>
      </p>
    </main>
  );
}