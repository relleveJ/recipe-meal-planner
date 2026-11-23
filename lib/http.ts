import { logApiCall } from "@/lib/api-log";

// Shared fetch helper: every external API call times out after 8 seconds (SRS NFR-02).
export class ExternalApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getProvider(url: string): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("themealdb")) return "themealdb";
    if (host.includes("thecocktaildb")) return "thecocktaildb";
    if (host.includes("nal.usda.gov")) return "usda";
    if (host.includes("openfoodfacts")) return "openfoodfacts";
    if (host.includes("open-meteo")) return "open-meteo";
    return null;
  } catch {
    return null;
  }
}

export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<T> {
  const provider = getProvider(url);
  if (provider) {
    void logApiCall(provider);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      throw new ExternalApiError(res.status, `External API returned status ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ExternalApiError) throw e;
    throw new ExternalApiError(504, "External API timed out or could not be reached");
  } finally {
    clearTimeout(timer);
  }
}