import { errorResponse } from "@/lib/api";

// FR-04 (DELETE: use createAdminClient().auth.admin.deleteUser(id); rows cascade) - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function GET() {
  return errorResponse(501, "NOT_IMPLEMENTED", "GET /api/v1/profile is not implemented yet.");
}

export async function PATCH() {
  return errorResponse(501, "NOT_IMPLEMENTED", "PATCH /api/v1/profile is not implemented yet.");
}

export async function DELETE() {
  return errorResponse(501, "NOT_IMPLEMENTED", "DELETE /api/v1/profile is not implemented yet.");
}
