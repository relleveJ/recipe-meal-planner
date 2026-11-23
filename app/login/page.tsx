"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

// FR-02: sign in with email and password.
export default function LoginPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setLoading(false);
    if (error) return setMessage(error.message);
    window.location.assign("/dashboard");
  }

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
        <input name="email" type="email" placeholder="Email" required className="rounded border p-2" />
        <input name="password" type="password" placeholder="Password" required className="rounded border p-2" />
        <button disabled={loading} className="rounded bg-black p-2 text-white disabled:opacity-50">
          {loading ? "Signing in..." : "Sign in"}
        </button>
        {message && <p className="text-sm">{message}</p>}
      </form>
      <p className="mt-4 text-sm">
        <Link href="/forgot-password" className="underline">Forgot password?</Link>{" "}
        | <Link href="/register" className="underline">Register</Link>
      </p>
    </main>
  );
}