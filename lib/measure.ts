/**
 * Measure parsing and conversion to grams (FR-06).
 */

export type ParsedMeasure = {
  amount: number;
  unit: string;
};

/**
 * Parses numeric strings including fractions like "1/2", "1 1/2", "1-1/2", decimals "1.5".
 */
function parseFraction(str: string): number | null {
  const trimmed = str.trim();
  if (!trimmed) return null;

  // Mixed fraction: "1 1/2" or "1-1/2"
  const mixedMatch = trimmed.match(/^(\d+)\s*[- ]\s*(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = parseInt(mixedMatch[1], 10);
    const num = parseInt(mixedMatch[2], 10);
    const den = parseInt(mixedMatch[3], 10);
    if (den === 0) return null;
    return whole + num / den;
  }

  // Simple fraction: "1/2"
  const fracMatch = trimmed.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = parseInt(fracMatch[1], 10);
    const den = parseInt(fracMatch[2], 10);
    if (den === 0) return null;
    return num / den;
  }

  // Plain number / decimal: "2", "2.5"
  const num = parseFloat(trimmed);
  return isNaN(num) ? null : num;
}

const UNIT_MAP: Record<string, string> = {
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilogram: "kg",
  kilograms: "kg",
  oz: "oz",
  ounce: "oz",
  ounces: "oz",
  lb: "lb",
  lbs: "lb",
  pound: "lb",
  pounds: "lb",
  ml: "ml",
  milliliter: "ml",
  milliliters: "ml",
  millilitre: "ml",
  millilitres: "ml",
  l: "l",
  liter: "l",
  liters: "l",
  litre: "l",
  litres: "l",
  tsp: "tsp",
  tsps: "tsp",
  teaspoon: "tsp",
  teaspoons: "tsp",
  tbsp: "tbsp",
  tbs: "tbsp",
  tbsps: "tbsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  cup: "cup",
  cups: "cup",
};

/**
 * Parse a measure string into {amount, unit} or null.
 * Handles fractions ("1/2", "1 1/2") and units g, kg, oz, lb, ml, l, tsp, tbsp, cup.
 * Returns null if not parseable or unrecognized unit.
 */
export function parseMeasure(measure: string): ParsedMeasure | null {
  if (!measure) return null;
  const raw = measure.trim().toLowerCase();

  // Pattern: amount (can have spaces/slashes) followed by unit
  // e.g. "1 1/2 cups", "2 tbsp", "250g", "100 ml"
  const match = raw.match(/^([\d\s\/\.-]+)\s*([a-zA-Z]+)$/);
  if (!match) return null;

  const amountStr = match[1].trim();
  const rawUnit = match[2].trim();

  const amount = parseFraction(amountStr);
  if (amount === null || amount <= 0) return null;

  const unit = UNIT_MAP[rawUnit];
  if (!unit) return null;

  return { amount, unit };
}

/**
 * Converts a parsed measure into grams.
 * ml and l count as 1 g per ml (1 ml = 1 g, 1 l = 1000 g).
 * tsp = 5 g, tbsp = 15 g, cup = 240 g.
 * oz = 28.35 g, lb = 453.59 g.
 * Anything else returns null.
 */
export function toGrams(parsed: ParsedMeasure): number | null {
  switch (parsed.unit) {
    case "g":
      return parsed.amount;
    case "kg":
      return parsed.amount * 1000;
    case "oz":
      return parsed.amount * 28.35;
    case "lb":
      return parsed.amount * 453.59;
    case "ml":
      return parsed.amount * 1;
    case "l":
      return parsed.amount * 1000;
    case "tsp":
      return parsed.amount * 5;
    case "tbsp":
      return parsed.amount * 15;
    case "cup":
      return parsed.amount * 240;
    default:
      return null;
  }
}
