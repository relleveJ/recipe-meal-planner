// Builds the "Email me this plan" message (FR-12). Pure function: easy to test.
export type PlanItem = { date: string; slot: string; title: string; servings: number };
export type GroceryLine = { name: string; quantity: string };

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildPlanEmail(input: {
  name: string;
  weekStart: string;
  items: PlanItem[];
  groceries: GroceryLine[];
}): { subject: string; html: string } {
  const rows = input.items
    .map(
      (i) =>
        `<tr><td>${esc(i.date)}</td><td>${esc(i.slot)}</td><td>${esc(i.title)}</td><td>${i.servings}</td></tr>`,
    )
    .join("");
  const groceries = input.groceries
    .map((g) => `<li>${esc(g.name)}${g.quantity ? ` - ${esc(g.quantity)}` : ""}</li>`)
    .join("");

  const html = `
    <h2>Hi ${esc(input.name || "there")}, here is your meal plan</h2>
    <p>Week starting ${esc(input.weekStart)}</p>
    <table border="1" cellpadding="6" cellspacing="0">
      <tr><th>Day</th><th>Meal</th><th>Recipe</th><th>Servings</th></tr>
      ${rows || "<tr><td colspan='4'>No meals planned yet.</td></tr>"}
    </table>
    <h3>Grocery list</h3>
    <ul>${groceries || "<li>Nothing to buy.</li>"}</ul>
  `;
  return { subject: `Your meal plan for the week of ${input.weekStart}`, html };
}