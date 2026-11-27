"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

/**
 * Handles residual Supabase auth hash fragments (#error=..., #access_token=...&type=recovery)
 * and query notifications (?verified=1, ?auth_error=...) cleanly across the app.
 */
export function AuthRedirectHandler() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const handledKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (hash && hash.length > 1) {
      const hashParams = new URLSearchParams(hash.slice(1));
      const hashError = hashParams.get("error");
      const hashErrorCode = hashParams.get("error_code");
      const hashErrorDesc = hashParams.get("error_description");
      const hashType = hashParams.get("type");

      if (hashError || hashErrorCode) {
        const message =
          hashErrorCode === "otp_expired"
            ? "This confirmation or reset link is invalid or has expired. Please request a new one."
            : hashErrorDesc || "Authentication link could not be verified.";

        const key = `hash:${message}`;
        if (handledKeyRef.current !== key) {
          handledKeyRef.current = key;
          toast.error(message);
        }

        if (pathname === "/") {
          const target =
            hashType === "recovery" || message.toLowerCase().includes("reset")
              ? "/forgot-password"
              : "/login";
          router.replace(`${target}?auth_error=${encodeURIComponent(message)}`);
          return;
        }

        window.history.replaceState(null, "", pathname + window.location.search);
        return;
      }

      if (hashType === "recovery" && hashParams.has("access_token") && pathname !== "/reset-password") {
        router.replace(`/reset-password${hash}`);
        return;
      }
    }

    const verified = searchParams.get("verified");
    if (verified === "1") {
      const key = `verified:${pathname}`;
      if (handledKeyRef.current !== key) {
        handledKeyRef.current = key;
        toast.success("Email confirmed! Your account is now verified.");
      }
      const next = new URLSearchParams(searchParams.toString());
      next.delete("verified");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
      return;
    }

    const signedIn = searchParams.get("signed_in");
    if (signedIn === "1") {
      const key = `signed_in:${pathname}`;
      if (handledKeyRef.current !== key) {
        handledKeyRef.current = key;
        toast.success("Signed in successfully. Welcome back!");
      }
      const next = new URLSearchParams(searchParams.toString());
      next.delete("signed_in");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
      return;
    }

    const authError = searchParams.get("auth_error");
    if (authError && pathname !== "/login" && pathname !== "/forgot-password" && pathname !== "/reset-password") {
      const key = `err:${authError}`;
      if (handledKeyRef.current !== key) {
        handledKeyRef.current = key;
        toast.error(authError);
      }
    }
  }, [pathname, router, searchParams]);

  return null;
}
