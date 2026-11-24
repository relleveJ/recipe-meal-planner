/**
 * Measure parsing and conversion to grams (FR-06).
 * Handles standard metric/imperial units, culinary count units (cloves, slices, cans, pinches),
 * fractions (including Unicode ½, ¼), ranges (1-2), and ingredient-aware piece weights.
 */

export type ParsedMeasure = {
  amount: number;
  unit: string;
};

// Unicode fraction mapping
const UNICODE_FRACTIONS: Record<string, string> = {
  "½": "1/2",
  "⅓": "1/3",
  "⅔": "2/3",
  "¼": "1/4",
  "¾": "3/4",
  "⅕": "1/5",
  "⅖": "2/5",
  "⅗": "3/5",
  "⅘": "4/5",
  "⅙": "1/6",
  "⅚": "5/6",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

/**
 * Normalizes fractions and ranges.
 * e.g. "1 ½" -> "1 1/2", "1-2" -> "1.5", "1 to 2" -> "1.5"
 */
function normalizeNumericString(input: string): string {
  let str = input.trim();

  // Replace unicode fractions
  for (const [uni, frac] of Object.entries(UNICODE_FRACTIONS)) {
    str = str.replace(new RegExp(uni, "g"), ` ${frac} `);
  }

  // Replace ranges like "1-2" or "1 to 2" with their midpoint average
  const rangeMatch = str.match(/^(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)$/i);
  if (rangeMatch) {
    const low = parseFloat(rangeMatch[1]);
    const high = parseFloat(rangeMatch[2]);
    if (!isNaN(low) && !isNaN(high)) {
      return String((low + high) / 2);
    }
  }

  return str.replace(/\s+/g, " ").trim();
}

/**
 * Parses numeric strings including fractions like "1/2", "1 1/2", "1-1/2", decimals "1.5".
 */
export function parseFraction(str: string): number | null {
  const normalized = normalizeNumericString(str);
  if (!normalized) return null;

  // Mixed fraction: "1 1/2" or "1-1/2"
  const mixedMatch = normalized.match(/^(\d+)\s*[- ]\s*(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = parseInt(mixedMatch[1], 10);
    const num = parseInt(mixedMatch[2], 10);
    const den = parseInt(mixedMatch[3], 10);
    if (den === 0) return null;
    return whole + num / den;
  }

  // Simple fraction: "1/2"
  const fracMatch = normalized.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = parseInt(fracMatch[1], 10);
    const den = parseInt(fracMatch[2], 10);
    if (den === 0) return null;
    return num / den;
  }

  // Plain number / decimal: "2", "2.5"
  const num = parseFloat(normalized);
  return isNaN(num) ? null : num;
}

const UNIT_MAP: Record<string, string> = {
  // Metric weights
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilogram: "kg",
  kilograms: "kg",
  mg: "mg",
  milligram: "mg",
  milligrams: "mg",

  // Imperial weights
  oz: "oz",
  ounce: "oz",
  ounces: "oz",
  lb: "lb",
  lbs: "lb",
  pound: "lb",
  pounds: "lb",

  // Liquid volumes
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
  dl: "dl",
  deciliter: "dl",
  deciliters: "dl",
  "fl oz": "fl_oz",
  "fl. oz.": "fl_oz",
  "fluid ounce": "fl_oz",
  "fluid ounces": "fl_oz",

  // Spoons & Cups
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

  // Culinary count units
  clove: "clove",
  cloves: "clove",
  pinch: "pinch",
  pinches: "pinch",
  dash: "dash",
  dashes: "dash",
  handful: "handful",
  handfuls: "handful",
  can: "can",
  cans: "can",
  tin: "can",
  tins: "can",
  slice: "slice",
  slices: "slice",
  stalk: "stalk",
  stalks: "stalk",
  rib: "stalk",
  ribs: "stalk",
  leaf: "leaf",
  leaves: "leaf",
  sprig: "sprig",
  sprigs: "sprig",
  stick: "stick",
  sticks: "stick",
  head: "head",
  heads: "head",
  bulb: "head",
  bulbs: "head",
  bunch: "bunch",
  bunches: "bunch",
  pack: "package",
  packet: "package",
  packets: "package",
  package: "package",
  packages: "package",
  pkg: "package",
  jar: "jar",
  jars: "jar",
  piece: "piece",
  pieces: "piece",
  pc: "piece",
  pcs: "piece",
  fillet: "fillet",
  fillets: "fillet",
  scoop: "scoop",
  scoops: "scoop",
  drop: "drop",
  drops: "drop",
};

/**
 * Parse a measure string into {amount, unit} or null.
 * Handles standard units, culinary measures, plain counts (e.g. "2"), and descriptive amounts ("to taste").
 */
export function parseMeasure(measure: string): ParsedMeasure | null {
  if (!measure) return null;
  const raw = measure.trim().toLowerCase();

  // 1. Check descriptive seasoning amounts (e.g. "to taste", "as needed", "pinch to taste", "pinch")
  if (/^(to taste|as needed|pinch to taste|for dusting|garnish|optional)$/i.test(raw)) {
    return { amount: 1, unit: "pinch" };
  }
  if (/^pinch$/i.test(raw)) {
    return { amount: 1, unit: "pinch" };
  }

  // 2. Pattern: amount followed by unit
  // e.g. "1 1/2 cups", "2 tbsp", "250g", "100 ml", "3 cloves"
  const match = raw.match(/^([\d\s\/\.-]+(?:½|⅓|⅔|¼|¾|⅛|⅜|⅝|⅞)?)\s*([a-zA-Z\s\.]+)?$/);
  if (match) {
    const amountStr = match[1]?.trim();
    const rawUnit = match[2]?.trim().replace(/\.$/, "") ?? "";

    const amount = parseFraction(amountStr);
    if (amount !== null && amount > 0) {
      if (!rawUnit) {
        // Plain count without unit (e.g. "2" eggs, "1" onion)
        return { amount, unit: "piece" };
      }

      const unit = UNIT_MAP[rawUnit];
      if (unit) {
        return { amount, unit };
      }

      // If unit is unrecognized word like "medium" or "large" or "small" (e.g. "1 medium")
      if (/^(small|medium|large|extra large|jumbo)$/i.test(rawUnit)) {
        return { amount, unit: "piece" };
      }
    }
  }

  // 3. Reverse pattern: unit followed by number (rare but appears, e.g. "can 1")
  const revMatch = raw.match(/^([a-zA-Z]+)\s+([\d\s\/\.-]+)$/);
  if (revMatch) {
    const rawUnit = revMatch[1].trim();
    const amount = parseFraction(revMatch[2].trim());
    const unit = UNIT_MAP[rawUnit];
    if (amount !== null && amount > 0 && unit) {
      return { amount, unit };
    }
  }

  return null;
}

/**
 * Typical culinary piece weights in grams for common whole ingredients.
 */
const INGREDIENT_PIECE_GRAMS: Record<string, number> = {
  egg: 50,
  eggs: 50,
  "egg white": 33,
  "egg yolk": 17,
  garlic: 4, // 1 clove
  onion: 150,
  onions: 150,
  shallot: 25,
  shallots: 25,
  potato: 175,
  potatoes: 175,
  tomato: 125,
  tomatoes: 125,
  carrot: 75,
  carrots: 75,
  lemon: 60,
  lemons: 60,
  lime: 45,
  limes: 45,
  apple: 180,
  apples: 180,
  banana: 120,
  bananas: 120,
  orange: 150,
  oranges: 150,
  avocado: 150,
  avocados: 150,
  "chicken breast": 175,
  "chicken breasts": 175,
  "chicken thigh": 100,
  "chicken thighs": 100,
  "chicken leg": 150,
  "chicken drumstick": 100,
  "bell pepper": 120,
  "bell peppers": 120,
  capsicum: 120,
  chili: 15,
  chillies: 15,
  cucumber: 200,
  zucchini: 200,
  courgette: 200,
  sausage: 60,
  sausages: 60,
  tortilla: 45,
  tortillas: 45,
};

/**
 * Converts a parsed measure into grams, optionally taking the ingredient name into account
 * for realistic piece scaling (e.g. 2 eggs = 100g, 1 onion = 150g).
 */
export function toGrams(parsed: ParsedMeasure, ingredientName = ""): number | null {
  const normName = ingredientName.toLowerCase().trim();

  switch (parsed.unit) {
    case "g":
      return parsed.amount;
    case "kg":
      return parsed.amount * 1000;
    case "mg":
      return parsed.amount * 0.001;
    case "oz":
      return parsed.amount * 28.35;
    case "lb":
      return parsed.amount * 453.59;
    case "ml":
      return parsed.amount * 1;
    case "l":
      return parsed.amount * 1000;
    case "dl":
      return parsed.amount * 100;
    case "fl_oz":
      return parsed.amount * 29.57;
    case "tsp":
      return parsed.amount * 5;
    case "tbsp":
      return parsed.amount * 15;
    case "cup":
      return parsed.amount * 240;
    case "clove":
      return parsed.amount * 4;
    case "pinch":
      return parsed.amount * 0.5;
    case "dash":
      return parsed.amount * 1;
    case "handful":
      return parsed.amount * 30;
    case "can":
      return parsed.amount * 400;
    case "slice":
      return parsed.amount * 25;
    case "stalk":
      return parsed.amount * 40;
    case "leaf":
      return parsed.amount * 1;
    case "sprig":
      return parsed.amount * 2;
    case "stick":
      // Standard US butter stick is 113g
      return parsed.amount * 113;
    case "head":
      if (normName.includes("garlic")) return parsed.amount * 40;
      return parsed.amount * 150;
    case "bunch":
      return parsed.amount * 100;
    case "package":
      return parsed.amount * 250;
    case "jar":
      return parsed.amount * 350;
    case "fillet":
      return parsed.amount * 150;
    case "scoop":
      return parsed.amount * 30;
    case "drop":
      return parsed.amount * 0.05;
    case "piece": {
      // Find matching item weight
      for (const [key, grams] of Object.entries(INGREDIENT_PIECE_GRAMS)) {
        if (normName.includes(key)) {
          return parsed.amount * grams;
        }
      }
      // Default realistic piece weight if unknown
      return parsed.amount * 100;
    }
    default:
      return null;
  }
}
