export type IngredientCategory =
  | "Produce"
  | "Meat & Seafood"
  | "Dairy & Eggs"
  | "Pantry & Spices"
  | "Bakery"
  | "Beverages"
  | "General";

export type IngredientMetadata = {
  category: IngredientCategory;
  description: string;
  badgeVariant: "default" | "secondary" | "outline" | "destructive";
};

export function getIngredientMetadata(name: string): IngredientMetadata {
  const n = name.toLowerCase().trim();

  // Meat & Seafood
  if (/\b(chicken|beef|pork|lamb|bacon|turkey|steak|duck|salmon|tuna|shrimp|prawn|fish|crab|cod|fillet|mince|ground beef)\b/.test(n)) {
    return {
      category: "Meat & Seafood",
      description: "Protein staple • Keep refrigerated under 4°C or freeze until cooking",
      badgeVariant: "destructive",
    };
  }

  // Dairy & Eggs
  if (/\b(milk|egg|eggs|cheese|cheddar|parmesan|mozzarella|butter|cream|yogurt|yoghurt|sour cream|feta)\b/.test(n)) {
    return {
      category: "Dairy & Eggs",
      description: "Perishable dairy • Check expiration date and keep chilled",
      badgeVariant: "secondary",
    };
  }

  // Aromatics
  if (/\b(garlic|onion|shallot|ginger|scallion|leek|spring onion)\b/.test(n)) {
    return {
      category: "Produce",
      description: "Aromatic vegetable • Store in a cool, dry, ventilated area",
      badgeVariant: "outline",
    };
  }

  // Fresh Fruits & Vegetables
  if (/\b(tomato|tomatoes|potato|potatoes|carrot|carrots|celery|pepper|peppers|spinach|lettuce|cucumber|broccoli|cauliflower|mushroom|mushrooms|avocado|lemon|lime|apple|banana|berry|berries|cilantro|coriander|parsley|basil|kale|zucchini|cabbage)\b/.test(n)) {
    return {
      category: "Produce",
      description: "Fresh produce • Choose firm items, wash thoroughly before meal prep",
      badgeVariant: "outline",
    };
  }

  // Bakery
  if (/\b(bread|bun|buns|baguette|tortilla|tortillas|pita|dough|croissant|wrap|wraps)\b/.test(n)) {
    return {
      category: "Bakery",
      description: "Bakery item • Keep sealed to preserve freshness",
      badgeVariant: "secondary",
    };
  }

  // Condiments & Oils
  if (/\b(oil|olive oil|sesame oil|vegetable oil|vinegar|soy sauce|fish sauce|sauce|paste|mustard|mayo|mayonnaise|ketchup|honey|syrup)\b/.test(n)) {
    return {
      category: "Pantry & Spices",
      description: "Condiment & cooking oil • Store upright in a cool pantry",
      badgeVariant: "secondary",
    };
  }

  // Spices & Seasonings
  if (/\b(salt|pepper|paprika|cumin|oregano|thyme|cinnamon|chili|curry|rosemary|clove|turmeric|nutmeg|bay leaf|seasoning)\b/.test(n)) {
    return {
      category: "Pantry & Spices",
      description: "Dried herbs & spices • Store in an airtight container away from heat",
      badgeVariant: "secondary",
    };
  }

  // Grains, Pasta & Legumes
  if (/\b(rice|pasta|spaghetti|noodle|noodles|flour|sugar|oats|bean|beans|lentil|lentils|chickpea|chickpeas|quinoa|cornstarch)\b/.test(n)) {
    return {
      category: "Pantry & Spices",
      description: "Dry pantry staple • Store sealed in a dry cupboard",
      badgeVariant: "secondary",
    };
  }

  return {
    category: "General",
    description: "Culinary ingredient • Select fresh for optimum flavor and balanced nutrition",
    badgeVariant: "outline",
  };
}

export function getIngredientImageUrl(name: string): string {
  const clean = name.trim();
  return `https://www.themealdb.com/images/ingredients/${encodeURIComponent(clean)}-Small.png`;
}
