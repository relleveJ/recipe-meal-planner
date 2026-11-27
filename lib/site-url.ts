import type { NextRequest } from "next/server";

function normalizeUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isLocalhostUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "0.0.0.0";
  } catch {
    return false;
  }
}

/**
 * Resolves the canonical public origin of the app.
 * Prevents falling back to localhost:3000 in deployed Vercel environments even if
 * NEXT_PUBLIC_SITE_URL was left unset or set to localhost during setup.
 */
export function getSiteUrl(req?: NextRequest): string {
  const configured = normalizeUrl(process.env.NEXT_PUBLIC_SITE_URL);
  const vercelProd = normalizeUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  const vercelPreview = normalizeUrl(process.env.VERCEL_URL);

  if (configured && (process.env.NODE_ENV !== "production" || !isLocalhostUrl(configured))) {
    return configured;
  }

  if (req && !isLocalhostUrl(req.nextUrl.origin)) {
    return req.nextUrl.origin;
  }

  if (vercelProd) return vercelProd;
  if (vercelPreview) return vercelPreview;
  if (req) return req.nextUrl.origin;
  return configured ?? "http://localhost:3000";
}
