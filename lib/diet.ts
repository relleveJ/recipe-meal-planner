export type DietType = "none" | "vegetarian" | "vegan" | "pescatarian";

export const ALLERGEN_KEYWORDS: Record<string, string[]> = {
  peanut: ["peanut", "peanuts", "peanut butter", "groundnut", "groundnuts"],
  "tree nut": [
    "almond", "almonds", "walnut", "walnuts", "cashew", "cashews",
    "pecan", "pecans", "pistachio", "pistachios", "hazelnut", "hazelnuts",
    "macadamia", "pine nut", "pine nuts", "chestnut", "chestnuts", "praline"
  ],
  milk: [
    "milk", "dairy", "butter", "cheese", "cream", "yogurt", "yoghurt",
    "ghee", "casein", "whey", "buttermilk", "parmesan", "mozzarella",
    "cheddar", "ricotta", "custard", "curd"
  ],
  egg: ["egg", "eggs", "mayonnaise", "mayo", "meringue", "egg white", "egg yolk"],
  "wheat/gluten": [
    "wheat", "flour", "gluten", "bread", "pasta", "semolina", "couscous",
    "barley", "rye", "spelt", "spaghetti", "macaroni", "noodle", "noodles",
    "breadcrumbs", "soy sauce"
  ],
  soy: ["soy", "soya", "tofu", "edamame", "tempeh", "miso", "tamari", "soy sauce", "soybean", "soybeans"],
  fish: [
    "fish", "salmon", "tuna", "cod", "tilapia", "trout", "halibut",
    "sardine", "sardines", "anchovy", "anchovies", "mackerel", "snapper",
    "bass", "pollock", "catfish", "haddock", "swordfish"
  ],
  shellfish: [
    "shrimp", "shrimps", "prawn", "prawns", "crab", "crabs", "lobster", "lobsters",
    "mussel", "mussels", "clam", "clams", "oyster", "oysters", "scallop", "scallops",
    "squid", "calamari", "octopus", "crawfish", "crayfish"
  ],
  sesame: ["sesame", "tahini", "sesame oil", "sesame seed", "sesame seeds"],
};

export const MEAT_KEYWORDS = [
  "beef", "pork", "chicken", "turkey", "lamb", "mutton", "veal", "bacon",
  "ham", "sausage", "sausages", "duck", "goose", "venison", "prosciutto",
  "pancetta", "pepperoni", "steak", "steaks", "mince", "ground beef",
  "pork chop", "ribs", "lard", "meat", "chorizo", "salami", "meatball", "meatballs"
];

export const ANIMAL_PRODUCT_KEYWORDS = [
  "milk", "butter", "cheese", "cream", "yogurt", "yoghurt", "ghee",
  "egg", "eggs", "mayonnaise", "honey", "gelatin", "gelatine", "whey",
  "casein", "lard", "parmesan", "cheddar", "mozzarella"
];

function containsKeyword(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => {
    // Whole-word regex allowing simple trailing 's' or 'es'
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}(?:s|es)?\\b`, "i");
    return regex.test(lower);
  });
}

/**
 * Checks if a recipe matches a specific dietary preference.
 * - none: matches everything
 * - vegetarian: no meat, no fish, no shellfish
 * - vegan: no meat, no fish, no shellfish, no animal products
 * - pescatarian: no meat (fish and shellfish allowed)
 */
export function matchesDiet(
  recipe: { ingredients: { name: string }[] },
  diet: string
): boolean {
  if (!diet || diet === "none") return true;

  const fishAndShellfish = [
    ...ALLERGEN_KEYWORDS.fish,
    ...ALLERGEN_KEYWORDS.shellfish,
  ];

  for (const ing of recipe.ingredients) {
    const name = ing.name;

    // Check meat
    if (containsKeyword(name, MEAT_KEYWORDS)) {
      return false; // No meat in vegetarian, vegan, or pescatarian
    }

    if (diet === "vegetarian") {
      if (containsKeyword(name, fishAndShellfish)) {
        return false;
      }
    }

    if (diet === "vegan") {
      if (containsKeyword(name, fishAndShellfish)) {
        return false;
      }
      if (containsKeyword(name, ANIMAL_PRODUCT_KEYWORDS)) {
        return false;
      }
    }
  }

  return true;
}

export type AllergenMatch = {
  allergen: string;
  ingredient: string;
};

/**
 * Detects whether any ingredient in the recipe matches the user's allergens.
 */
export function findAllergens(
  recipe: { ingredients: { name: string }[] },
  allergens: string[]
): AllergenMatch[] {
  if (!allergens || allergens.length === 0) return [];

  const results: AllergenMatch[] = [];
  const seen = new Set<string>();

  for (const allergen of allergens) {
    const keywords = ALLERGEN_KEYWORDS[allergen];
    if (!keywords) continue;

    for (const ing of recipe.ingredients) {
      if (containsKeyword(ing.name, keywords)) {
        const key = `${allergen}:${ing.name}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({ allergen, ingredient: ing.name });
        }
      }
    }
  }

  return results;
}

const OFF_ALLERGEN_ALIASES: Record<string, string[]> = {
  peanut: ["peanut", "peanuts"],
  "tree nut": ["nuts", "tree nut", "tree-nuts", "almond", "hazelnut", "walnut", "cashew", "pistachio", "pecan"],
  milk: ["milk", "dairy", "lactose"],
  egg: ["egg", "eggs"],
  "wheat/gluten": ["gluten", "wheat", "barley", "rye", "oats"],
  soy: ["soy", "soybeans", "soya"],
  fish: ["fish"],
  shellfish: ["crustaceans", "molluscs", "shellfish", "shrimp", "crab", "lobster"],
  sesame: ["sesame", "sesame-seeds", "sesame seeds"],
};

/**
 * Matches a packaged product's Open Food Facts allergen tags and title against the user's saved allergens.
 */
export function findProductAllergens(
  product: { name: string; allergens?: string[] },
  userAllergens: string[]
): string[] {
  if (!userAllergens || userAllergens.length === 0) return [];

  const tagText = (product.allergens ?? []).join(" ").toLowerCase();
  const matched: string[] = [];

  for (const allergen of userAllergens) {
    const aliases = OFF_ALLERGEN_ALIASES[allergen] ?? [allergen];
    const keywords = ALLERGEN_KEYWORDS[allergen] ?? [];

    const hitByTag = aliases.some((alias) => tagText.includes(alias));
    const hitByName = containsKeyword(product.name, keywords);

    if (hitByTag || hitByName) {
      matched.push(allergen);
    }
  }

  return matched;
}
