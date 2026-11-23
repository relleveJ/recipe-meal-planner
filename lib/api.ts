import { NextResponse } from "next/server";
import { ExternalApiError } from "@/lib/http";

// One error format for the whole API (SRS section 7.3):
// { "error": { "code": "NOT_FOUND", "message": "Recipe not found" } }
export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "INTERNAL"
  | "BAD_GATEWAY"
  | "NOT_IMPLEMENTED";

export function errorResponse(status: number, code: ErrorCode, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function handleError(e: unknown) {
  if (e instanceof ExternalApiError) {
    const status = e.status === 429 ? 429 : 502;
    return errorResponse(status, status === 429 ? "RATE_LIMITED" : "BAD_GATEWAY", e.message);
  }
  console.error(e);
  return errorResponse(500, "INTERNAL", "Something went wrong");
}