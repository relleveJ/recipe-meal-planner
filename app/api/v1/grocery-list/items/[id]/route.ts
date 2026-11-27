import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { mondayOf } from "@/lib/dates";

type Ctx = { params: Promise<{ id: string }> };

const patchCheckSchema = z.object({
  week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  checked: z.boolean(),
});

// PATCH /api/v1/grocery-list/items/[id] (Member, FR-10)
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to check grocery items");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;
  const { id } = await params;
  const itemKey = decodeURIComponent(id);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const parsed = patchCheckSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  const { week, checked } = parsed.data;
  const weekStart = mondayOf(week);

  try {
    const { error } = await supabase.from("grocery_checks").upsert(
      {
        user_id: user.id,
        week_start: weekStart,
        item_key: itemKey,
        checked,
      },
      { onConflict: "user_id,week_start,item_key" }
    );

    if (error) return handleError(error);

    return NextResponse.json({ ok: true, itemKey, checked });
  } catch (e) {
    return handleError(e);
  }
}
