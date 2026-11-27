// Builds the "Email me this plan" and Sunday weekly digest message (FR-12, FR-16).
// Uses table-based layout and inline CSS for maximum Gmail / Outlook / Apple Mail compatibility.
import { getSiteUrl, isLocalhostUrl } from "@/lib/site-url";

export type PlanItem = { date: string; slot: string; title: string; servings: number };
export type GroceryLine = { name: string; quantity: string };

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDay(dateStr: string): string {
  try {
    const d = new Date(`${dateStr}T00:00:00Z`);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return dateStr;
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
}): { subject: string; html: string } {
  const rawSiteUrl = getSiteUrl();
  const siteUrl = isLocalhostUrl(rawSiteUrl) && process.env.NODE_ENV === "production" ? "" : rawSiteUrl;
  const recipientName = esc(input.name || "there");
  const weekStart = esc(input.weekStart);

  const mealRows = input.items
    .map((i, idx) => {
      const badge = slotBadgeStyle(i.slot);
      const borderTop = idx === 0 ? "none" : "1px solid #e5e7eb";
      return `
        <tr>
          <td style="padding:12px 14px;border-top:${borderTop};font-size:13px;color:#374151;white-space:nowrap;">
            ${esc(formatDay(i.date))}
          </td>
          <td style="padding:12px 10px;border-top:${borderTop};white-space:nowrap;">
            <span style="display:inline-block;padding:3px 9px;border-radius:999px;background-color:${badge.bg};color:${badge.fg};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.4px;">
              ${esc(badge.label)}
            </span>
          </td>
          <td style="padding:12px 14px;border-top:${borderTop};font-size:14px;font-weight:600;color:#111827;">
            ${esc(i.title)}
          </td>
          <td style="padding:12px 14px;border-top:${borderTop};text-align:right;white-space:nowrap;">
            <span style="display:inline-block;padding:2px 8px;border-radius:6px;background-color:#f3f4f6;color:#1f2937;font-size:12px;font-weight:600;font-family:monospace;">
              ${i.servings}x
            </span>
          </td>
        </tr>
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
  <title>Weekly Meal Plan - ${weekStart}</title>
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
                Hi ${recipientName}, your weekly plan is ready
              </h1>
              <p style="margin:8px 0 0 0;font-size:13px;color:#d4d4d8;">
                Week starting <strong style="color:#ffffff;">${weekStart}</strong>
              </p>
            </td>
          </tr>

          <!-- Quick Summary Strip -->
          <tr>
            <td style="padding:18px 28px;background-color:#fafafa;border-bottom:1px solid #e4e4e7;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="50%" style="padding-right:8px;">
                    <div style="background-color:#ffffff;border:1px solid #e4e4e7;border-radius:10px;padding:12px 14px;">
                      <p style="margin:0;font-size:11px;color:#71717a;text-transform:uppercase;font-weight:700;">Planned Meals</p>
                      <p style="margin:4px 0 0 0;font-size:20px;font-weight:800;color:#18181b;">${input.items.length}</p>
                    </div>
                  </td>
                  <td width="50%" style="padding-left:8px;">
                    <div style="background-color:#ffffff;border:1px solid #e4e4e7;border-radius:10px;padding:12px 14px;">
                      <p style="margin:0;font-size:11px;color:#71717a;text-transform:uppercase;font-weight:700;">Grocery Items</p>
                      <p style="margin:4px 0 0 0;font-size:20px;font-weight:800;color:#059669;">${input.groceries.length}</p>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Scheduled Meals Section -->
          <tr>
            <td style="padding:24px 28px 8px 28px;">
              <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#111827;">
                Weekly Meal Schedule
              </h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e4e4e7;border-radius:10px;overflow:hidden;border-collapse:separate;">
                <thead>
                  <tr style="background-color:#f8fafc;">
                    <th align="left" style="padding:10px 14px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;border-bottom:1px solid #e4e4e7;">Day</th>
                    <th align="left" style="padding:10px 10px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;border-bottom:1px solid #e4e4e7;">Slot</th>
                    <th align="left" style="padding:10px 14px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;border-bottom:1px solid #e4e4e7;">Recipe</th>
                    <th align="right" style="padding:10px 14px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;border-bottom:1px solid #e4e4e7;">Servings</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    mealRows ||
                    `<tr><td colspan="4" style="padding:16px;text-align:center;font-size:13px;color:#71717a;">No meals planned for this week yet.</td></tr>`
                  }
                </tbody>
              </table>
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

  return {
    subject: `Your Meal Plan & Grocery List — Week of ${input.weekStart}`,
    html,
  };
}
