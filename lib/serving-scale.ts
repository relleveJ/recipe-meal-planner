import { parseMeasure } from "@/lib/measure";

export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 20;
export const DEFAULT_BASE_SERVINGS = 4;
export const SERVING_PRESETS = [1, 2, 4, 6] as const;

export type ServingsValidation = {
  valid: boolean;
  value: number | null;
  error?: string;
};

/**
 * Formats a numeric serving value cleanly (up to 2 decimal places, trailing zeroes stripped).
 */
export function formatServingNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

/**
 * Clamps a numeric value to [1, 20] rounded to at most 2 decimal places.
 */
export function clampServings(value: number): number {
  if (!Number.isFinite(value)) return MIN_SERVINGS;
  const clamped = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, value));
  return Math.round(clamped * 100) / 100;
}

/**
 * Validates raw user input for servings (supports whole numbers and reasonable decimals in 1..20).
 */
export function validateServingsInput(raw: string): ServingsValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, value: null, error: "Please enter a serving quantity (1–20)." };
  }

  if (!/^\d+(?:\.\d{0,2})?$/.test(trimmed)) {
    const parsedLoose = Number(trimmed);
    if (!Number.isFinite(parsedLoose)) {
      return { valid: false, value: null, error: "Enter a valid number between 1 and 20." };
    }
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { valid: false, value: null, error: "Enter a valid number between 1 and 20." };
  }
  if (num < MIN_SERVINGS) {
    return { valid: false, value: num, error: `Minimum is ${MIN_SERVINGS} serving.` };
  }
  if (num > MAX_SERVINGS) {
    return { valid: false, value: num, error: `Maximum is ${MAX_SERVINGS} servings.` };
  }

  const rounded = Math.round(num * 100) / 100;
  return { valid: true, value: rounded };
}

const DESCRIPTIVE_MEASURE_RE =
  /^(to taste|as needed|pinch to taste|for dusting|garnish|optional)$/i;

/**
 * Scales an ingredient measure string using the exact ratio `(targetServings / baseServings)`
 * aligned with server-side grocery consolidation in `lib/grocery.ts`.
 */
export function formatScaledMeasure(
  rawMeasure: string,
  baseServings: number,
  targetServings: number,
): string {
  const trimmed = (rawMeasure ?? "").trim();
  if (!trimmed) return "";

  const safeBase = baseServings > 0 ? baseServings : DEFAULT_BASE_SERVINGS;
  const safeTarget = clampServings(targetServings);

  if (Math.abs(safeTarget - safeBase) < 0.001) {
    return trimmed;
  }

  if (DESCRIPTIVE_MEASURE_RE.test(trimmed)) {
    return trimmed;
  }

  const parsed = parseMeasure(trimmed);
  if (!parsed) {
    return trimmed;
  }

  const scaled = Math.round(parsed.amount * (safeTarget / safeBase) * 100) / 100;
  const amountText = String(scaled);

  // Preserve friendly display unit formatting (avoid "2 piece" when raw was just "2" or "1 large")
  if (parsed.unit === "piece") {
    const rawUnitOnly = trimmed.replace(/^[\d\s/.\-½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]+/, "").trim();
    return rawUnitOnly ? `${amountText} ${rawUnitOnly}` : amountText;
  }

  return `${amountText} ${parsed.unit}`;
}

export function scaleRecipeIngredients(
  ingredients: Array<{ name: string; measure: string }>,
  baseServings: number,
  targetServings: number,
): Array<{ name: string; measure: string; scaledMeasure: string }> {
  return ingredients.map((ing) => ({
    name: ing.name,
    measure: ing.measure,
    scaledMeasure: formatScaledMeasure(ing.measure, baseServings, targetServings),
  }));
}
