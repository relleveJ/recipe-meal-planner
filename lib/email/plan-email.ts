// Builds the "Email me this week's plan", "Email me this plan", and Sunday weekly digest email (FR-12, FR-16).
// Uses table-based layout and inline CSS for maximum Gmail / Outlook / Apple Mail compatibility.
import { getSiteUrl, isLocalhostUrl } from "@/lib/site-url";
import { addDays, weekDates } from "@/lib/dates";

export type PlanItem = {
  date: string;
  slot: string;
  title: string;
  servings: number;
  recipeId?: string;
  description?: string | null;
};
export type GroceryLine = { name: string; quantity: string };

const SLOT_SORT_ORDER: Record<string, number> = {
  breakfast: 1,
  lunch: 2,
  dinner: 3,
  snack: 4,
};

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDayFull(dateStr: string): string {
  try {
    const d = new Date(`${dateStr}T00:00:00Z`);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return dateStr;
  }
}

function formatWeekRangeText(weekStart: string): string {
  try {
    const start = new Date(`${weekStart}T00:00:00Z`);
    const end = new Date(`${addDays(weekStart, 6)}T00:00:00Z`);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return weekStart;
    const sTxt = start.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const eTxt = end.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    return `${sTxt} – ${eTxt}`;
  } catch {
    return weekStart;
  }
}

function slotBadgeStyle(slot: string): { bg: string; fg: string; label: string } {
  const s = slot.toLowerCase();
  if (s === "breakfast") return { bg: "#fef3c7", fg: "#b45309", label: "Breakfast" };
  if (s === "lunch") return { bg: "#ffedd5", fg: "#c2410c", label: "Lunch" };
  if (s === "dinner") return { bg: "#e0e7ff", fg: "#4338ca", label: "Dinner" };
  if (s === "snack") return { bg: "#fce7f3", fg: "#be185d", label: "Snack" };
  return { bg: "#f3f4f6", fg: "#374151", label: slot };
}

export function buildPlanEmail(input: {
  name: string;
  weekStart: string;
  items: PlanItem[];
  groceries: GroceryLine[];
  mode?: "planner" | "grocery";
}): { subject: string; html: string } {
  const rawSiteUrl = getSiteUrl();
  const siteUrl = isLocalhostUrl(rawSiteUrl) && process.env.NODE_ENV === "production" ? "" : rawSiteUrl;
  const recipientName = esc(input.name || "there");
  const weekRange = formatWeekRangeText(input.weekStart);
  const weekRangeEsc = esc(weekRange);
  const isPlannerMode = input.mode === "planner";

  // Group scheduled meals by day (Monday -> Sunday)
  const weekDays = weekDates(input.weekStart);
  const dayMap = new Map<string, PlanItem[]>();
  for (const d of weekDays) {
    dayMap.set(d, []);
  }
  for (const item of input.items) {
    const list = dayMap.get(item.date) ?? [];
    list.push(item);
    dayMap.set(item.date, list);
  }

  let activeDaysCount = 0;
  for (const dayItems of dayMap.values()) {
    if (dayItems.length > 0) activeDaysCount++;
    dayItems.sort(
      (a, b) => (SLOT_SORT_ORDER[a.slot.toLowerCase()] ?? 99) - (SLOT_SORT_ORDER[b.slot.toLowerCase()] ?? 99),
    );
  }

  const orderedDates = Array.from(dayMap.keys()).sort();
  const daySectionsHtml = orderedDates
    .map((dateStr, dayIdx) => {
      const dayItems = dayMap.get(dateStr) ?? [];
      const dayLabel = esc(formatDayFull(dateStr));
      const countLabel =
        dayItems.length === 0
          ? "No meals planned"
          : `${dayItems.length} ${dayItems.length === 1 ? "meal" : "meals"}`;

      const mealsRowsHtml =
        dayItems.length === 0
          ? `
            <tr>
              <td colspan="3" style="padding:10px 14px;font-size:12px;color:#9ca3af;font-style:italic;background-color:#ffffff;">
                Nothing scheduled for this day
              </td>
            </tr>
          `
          : dayItems
              .map((item, idx) => {
                const badge = slotBadgeStyle(item.slot);
                const borderTop = idx === 0 ? "none" : "1px solid #f1f5f9";
                const recipeHref =
                  siteUrl && item.recipeId
                    ? `${esc(siteUrl)}/recipes/${encodeURIComponent(item.recipeId)}`
                    : "";
                const servingText = `${item.servings} ${item.servings === 1 ? "serving" : "servings"}`;

                return `
                  <tr>
                    <td style="padding:11px 12px 11px 14px;border-top:${borderTop};vertical-align:top;width:92px;white-space:nowrap;">
                      <span style="display:inline-block;padding:3px 9px;border-radius:999px;background-color:${badge.bg};color:${badge.fg};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.4px;">
                        ${esc(badge.label)}
                      </span>
                    </td>
                    <td style="padding:10px 10px;border-top:${borderTop};vertical-align:top;">
                      ${
                        recipeHref
                          ? `<a href="${recipeHref}" style="font-size:14px;font-weight:700;color:#111827;text-decoration:none;">${esc(item.title)}</a>`
                          : `<span style="font-size:14px;font-weight:700;color:#111827;">${esc(item.title)}</span>`
                      }
                      ${
                        item.description
                          ? `<p style="margin:3px 0 0 0;font-size:12px;color:#6b7280;">${esc(item.description)}</p>`
                          : ""
                      }
                    </td>
                    <td style="padding:10px 14px 10px 8px;border-top:${borderTop};text-align:right;vertical-align:top;white-space:nowrap;">
                      <span style="display:inline-block;padding:3px 9px;border-radius:6px;background-color:#f3f4f6;color:#1f2937;font-size:11px;font-weight:700;">
                        ${esc(servingText)}
                      </span>
                    </td>
                  </tr>
                `;
              })
              .join("");

      return `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e4e4e7;border-radius:10px;overflow:hidden;border-collapse:separate;margin-top:${dayIdx === 0 ? "0" : "12px"};background-color:#ffffff;">
          <thead>
            <tr style="background-color:#f8fafc;">
              <th colspan="2" align="left" style="padding:9px 14px;font-size:12px;font-weight:700;color:#0f172a;border-bottom:1px solid #e4e4e7;">
                ${dayLabel}
              </th>
              <th align="right" style="padding:9px 14px;font-size:11px;font-weight:600;color:${dayItems.length > 0 ? "#047857" : "#9ca3af"};border-bottom:1px solid #e4e4e7;white-space:nowrap;">
                ${esc(countLabel)}
              </th>
            </tr>
          </thead>
          <tbody>
            ${mealsRowsHtml}
          </tbody>
        </table>
      `;
    })
    .join("");

  const groceryRows = input.groceries
    .map((g, idx) => {
      const borderTop = idx === 0 ? "none" : "1px solid #f1f5f9";
      return `
        <tr>
          <td style="padding:10px 14px;border-top:${borderTop};font-size:14px;color:#1f2937;">
            <span style="display:inline-block;width:14px;height:14px;border:1.5px solid #9ca3af;border-radius:3px;vertical-align:middle;margin-right:10px;"></span>
            <span style="text-transform:capitalize;font-weight:500;vertical-align:middle;">${esc(g.name)}</span>
          </td>
          <td style="padding:10px 14px;border-top:${borderTop};text-align:right;white-space:nowrap;">
            ${
              g.quantity
                ? `<span style="display:inline-block;padding:2px 8px;border-radius:6px;background-color:#ecfdf5;color:#047857;font-size:12px;font-weight:600;">${esc(g.quantity)}</span>`
                : `<span style="font-size:12px;color:#9ca3af;">As needed</span>`
            }
          </td>
        </tr>
      `;
    })
    .join("");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Weekly Meal Plan - ${weekRangeEsc}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f5;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;box-shadow:0 4px 12px rgba(0,0,0,0.04);">
          <!-- Header Banner -->
          <tr>
            <td style="background:linear-gradient(135deg,#18181b 0%,#27272a 100%);padding:28px 28px 24px 28px;color:#ffffff;">
              <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#fb923c;">
                Recipe &amp; Meal Planner
              </p>
              <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:800;color:#ffffff;">
                Hi ${recipientName}, here is your ${isPlannerMode ? "weekly meal plan" : "plan &amp; grocery list"}
              </h1>
              <p style="margin:8px 0 0 0;font-size:13px;color:#d4d4d8;">
                Week of <strong style="color:#ffffff;">${weekRangeEsc}</strong> (Monday – Sunday)
              </p>
            </td>
          </tr>

          <!-- Quick Summary Strip -->
          <tr>
            <td style="padding:18px 28px;background-color:#fafafa;border-bottom:1px solid #e4e4e7;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="33.33%" style="padding-right:6px;">
                    <div style="background-color:#ffffff;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
                      <p style="margin:0;font-size:10px;color:#71717a;text-transform:uppercase;font-weight:700;">Planned Meals</p>
                      <p style="margin:4px 0 0 0;font-size:20px;font-weight:800;color:#18181b;">${input.items.length}</p>
                    </div>
                  </td>
                  <td width="33.33%" style="padding:0 3px;">
                    <div style="background-color:#ffffff;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
                      <p style="margin:0;font-size:10px;color:#71717a;text-transform:uppercase;font-weight:700;">Active Days</p>
                      <p style="margin:4px 0 0 0;font-size:20px;font-weight:800;color:#d97706;">${activeDaysCount} / 7</p>
                    </div>
                  </td>
                  <td width="33.33%" style="padding-left:6px;">
                    <div style="background-color:#ffffff;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
                      <p style="margin:0;font-size:10px;color:#71717a;text-transform:uppercase;font-weight:700;">Grocery Items</p>
                      <p style="margin:4px 0 0 0;font-size:20px;font-weight:800;color:#059669;">${input.groceries.length}</p>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Day-by-Day Scheduled Meals Section (Monday to Sunday) -->
          <tr>
            <td style="padding:24px 28px 8px 28px;">
              <h2 style="margin:0 0 4px 0;font-size:16px;font-weight:700;color:#111827;">
                Weekly Meal Schedule (Mon – Sun)
              </h2>
              <p style="margin:0 0 14px 0;font-size:12px;color:#6b7280;">
                Organized day by day with your scheduled recipes, meal types, and serving sizes.
              </p>
              ${daySectionsHtml}
            </td>
          </tr>

          <!-- Grocery Checklist Section -->
          <tr>
            <td style="padding:20px 28px 24px 28px;">
              <h2 style="margin:0 0 4px 0;font-size:16px;font-weight:700;color:#111827;">
                Consolidated Grocery Checklist
              </h2>
              <p style="margin:0 0 12px 0;font-size:12px;color:#6b7280;">
                Duplicate ingredients are merged and items already in your pantry have been subtracted.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e4e4e7;border-radius:10px;overflow:hidden;border-collapse:separate;">
                <tbody>
                  ${
                    groceryRows ||
                    `<tr><td style="padding:16px;text-align:center;font-size:13px;color:#71717a;">Nothing left to buy — your pantry covers it all!</td></tr>`
                  }
                </tbody>
              </table>
            </td>
          </tr>

          ${
            siteUrl
              ? `
          <!-- CTA Buttons -->
          <tr>
            <td align="center" style="padding:0 28px 28px 28px;">
              <a href="${esc(siteUrl)}/planner" style="display:inline-block;background-color:#18181b;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:11px 20px;border-radius:8px;margin-right:8px;">
                Open Weekly Planner
              </a>
              <a href="${esc(siteUrl)}/grocery" style="display:inline-block;background-color:#f4f4f5;color:#18181b;text-decoration:none;font-size:13px;font-weight:600;padding:11px 20px;border-radius:8px;border:1px solid #d4d4d8;">
                View Interactive Grocery List
              </a>
            </td>
          </tr>
          `
              : ""
          }

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;background-color:#fafafa;border-top:1px solid #e4e4e7;text-align:center;">
              <p style="margin:0;font-size:11px;color:#71717a;line-height:1.5;">
                Sent via Recipe &amp; Meal Planner. You can turn Sunday 8:00 AM PHT weekly emails on or off anytime in your Profile settings.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const subject = isPlannerMode
    ? `Your Weekly Meal Plan — Week of ${weekRange}`
    : `Your Meal Plan & Grocery List — Week of ${weekRange}`;

  return {
    subject,
    html,
  };
}
