import { errorResponse } from "@/lib/api";

// FR-11 (lib/services/openfoodfacts.ts) - TODO: implement. Check the user's session (lib/supabase/server.ts) first.

export async function POST() {
  return errorResponse(501, "NOT_IMPLEMENTED", "POST /api/v1/pantry/barcode is not implemented yet.");
}
