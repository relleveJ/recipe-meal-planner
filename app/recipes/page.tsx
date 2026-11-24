"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Search,
  Loader2,
  UtensilsCrossed,
  AlertCircle,
  ArrowRight,
  Salad,
  CalendarPlus,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  GlassWater,
  Sparkles,
  Info,
  CheckCircle2,
} from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";
import { mondayOf } from "@/lib/dates";

type RecipeItem = {
  id: string;
  title: string;
  image: string | null;
  category?: string | null;
  area?: string | null;
};

type DrinkItem = {
  id: string;
  name: string;
  image: string | null;
  category?: string | null;
  glass?: string | null;
  instructions?: string | null;
};

type SearchType = "q" | "category" | "area" | "ingredient";

const SEARCH_OPTIONS: { value: SearchType; label: string; placeholder: string }[] = [
  { value: "q", label: "Keyword", placeholder: "e.g. Curry, Pie, Soup, Filipino, Adobo..." },
  { value: "category", label: "Category", placeholder: "e.g. Seafood, Beef, Dessert, Pasta..." },
  { value: "area", label: "Cuisine / Area", placeholder: "e.g. Filipino, Italian, Mexican, Japanese..." },
  { value: "ingredient", label: "Main Ingredient", placeholder: "e.g. Chicken, Tomato, Egg, Salmon..." },
];

const QUICK_FILTERS = [
  { label: "All Recipes", type: "all", value: "" },
  { label: "🇵🇭 Filipino", type: "area", value: "Filipino" },
  { label: "🇮🇹 Italian", type: "area", value: "Italian" },
  { label: "🇲🇽 Mexican", type: "area", value: "Mexican" },
  { label: "🇯🇵 Japanese", type: "area", value: "Japanese" },
  { label: "🦐 Seafood", type: "category", value: "Seafood" },
  { label: "🍗 Chicken", type: "category", value: "Chicken" },
  { label: "🥩 Beef", type: "category", value: "Beef" },
  { label: "🥗 Vegetarian", type: "category", value: "Vegetarian" },
  { label: "🍝 Pasta", type: "category", value: "Pasta" },
  { label: "🍰 Dessert", type: "category", value: "Dessert" },
  { label: "🍳 Breakfast", type: "category", value: "Breakfast" },
] as const;

const PAGE_SIZE = 12;

export default function RecipesPage() {
  const [activeTab, setActiveTab] = useState<"food" | "drinks">("food");
  const [searchType, setSearchType] = useState<SearchType>("q");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedChip, setSelectedChip] = useState<string>("All Recipes");

  // Food recipes state
  const [recipes, setRecipes] = useState<RecipeItem[] | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [completedRecipeIds, setCompletedRecipeIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userDiet, setUserDiet] = useState<string | null>(null);
  const [matchDiet, setMatchDiet] = useState(false);
  const [filterInfo, setFilterInfo] = useState<string | null>(null);

  // Drinks state (TheCocktailDB)
  const [drinks, setDrinks] = useState<DrinkItem[] | null>(null);
  const [drinksLoading, setDrinksLoading] = useState(false);
  const [drinksPage, setDrinksPage] = useState(1);
  const [viewingDrink, setViewingDrink] = useState<DrinkItem | null>(null);
  const [drinkDetailLoading, setDrinkDetailLoading] = useState(false);

  const isInitialMount = useRef(true);

  // Debounce user input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  // Load initial recipes, user dietary preference, and favorites on mount
  useEffect(() => {
    let active = true;

    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const todayStr = new Date().toISOString().split("T")[0];
        const monday = mondayOf(todayStr);

        const [recipeRes, profileRes, favRes, groceryRes] = await Promise.all([
          fetch("/api/v1/recipes"),
          fetch("/api/v1/profile").catch(() => null),
          fetch("/api/v1/favorites").catch(() => null),
          fetch(`/api/v1/grocery-list?week=${monday}`).catch(() => null),
        ]);

        if (!active) return;

        if (recipeRes.ok) {
          const data = await recipeRes.json();
          setRecipes(data.recipes ?? []);
        }

        if (profileRes && profileRes.ok) {
          const profData = await profileRes.json();
          if (profData.profile?.dietary_preference && profData.profile.dietary_preference !== "none") {
            setUserDiet(profData.profile.dietary_preference);
            setMatchDiet(true);
          }
        }

        if (favRes && favRes.ok) {
          const favData = await favRes.json();
          const ids = new Set<string>((favData.favorites ?? []).map((f: { recipe_id: string }) => f.recipe_id));
          setFavoriteIds(ids);
        }

        if (groceryRes && groceryRes.ok) {
          const gData = await groceryRes.json();
          setCompletedRecipeIds(gData.completedRecipeIds ?? []);
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Failed to load default recipes";
        setError(msg);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitial();

    return () => {
      active = false;
    };
  }, []);

  // Fetch drinks on demand when switching to drinks tab
  const fetchDrinks = useCallback(async (searchQuery = "") => {
    setDrinksLoading(true);
    try {
      const url = searchQuery.trim()
        ? `/api/v1/suggestions/drinks?q=${encodeURIComponent(searchQuery.trim())}`
        : `/api/v1/suggestions/drinks?all=true`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setDrinks(data.drinks ?? []);
      } else {
        setDrinks([]);
      }
    } catch {
      setDrinks([]);
    } finally {
      setDrinksLoading(false);
    }
  }, []);

  // Trigger search when activeTab switches to drinks or search parameters change
  useEffect(() => {
    if (activeTab !== "drinks") return;
    let active = true;

    const timer = setTimeout(() => {
      if (active) {
        fetchDrinks(debouncedQuery);
        setDrinksPage(1);
      }
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeTab, debouncedQuery, fetchDrinks]);

  // Execute food recipe search
  const executeFoodSearch = useCallback(async (
    searchTerm: string,
    stype: SearchType,
    chipLabel: string,
    dietFilter: boolean
  ) => {
    setLoading(true);
    setError(null);
    setFilterInfo(null);
    setCurrentPage(1);

    try {
      const dietQuery = dietFilter ? "&diet=profile" : "";
      let url = "/api/v1/recipes";

      const trimmed = searchTerm.trim();
      if (trimmed) {
        url = `/api/v1/recipes?${stype}=${encodeURIComponent(trimmed)}${dietQuery}`;
      } else {
        // Find if chip corresponds to an area or category
        const chip = QUICK_FILTERS.find((f) => f.label === chipLabel);
        if (chip && chip.type !== "all" && chip.value) {
          url = `/api/v1/recipes?${chip.type}=${encodeURIComponent(chip.value)}${dietQuery}`;
        } else {
          url = `/api/v1/recipes${dietQuery ? `?${dietQuery.slice(1)}` : ""}`;
        }
      }

      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to fetch recipes");
      }

      setRecipes(data.recipes ?? []);
      if (data.diet && data.checked !== undefined) {
        setFilterInfo(`Filtered for ${data.diet} diet (${data.checked} recipes verified)`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Recipes are temporarily unavailable";
      setError(msg);
      setRecipes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search effect for food recipes
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (activeTab !== "food") return;

    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        executeFoodSearch(debouncedQuery, searchType, selectedChip, matchDiet);
      }
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [debouncedQuery, searchType, matchDiet, activeTab, executeFoodSearch, selectedChip]);


  // Quick Chip Click Handler
  function handleChipClick(chip: (typeof QUICK_FILTERS)[number]) {
    setSelectedChip(chip.label);
    setQuery("");
    setDebouncedQuery("");
    if (chip.type === "all") {
      setSearchType("q");
    } else {
      setSearchType(chip.type);
    }
    executeFoodSearch("", chip.type === "all" ? "q" : chip.type, chip.label, matchDiet);
  }

  // Open Drink Details
  async function handleOpenDrinkDetail(drink: DrinkItem) {
    setViewingDrink(drink);
    setDrinkDetailLoading(true);
    try {
      const res = await fetch(`/api/v1/suggestions/drinks?id=${encodeURIComponent(drink.id)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.drink) {
          setViewingDrink(data.drink);
        }
      }
    } catch {
      // Use basic info
    } finally {
      setDrinkDetailLoading(false);
    }
  }

  const currentOption = SEARCH_OPTIONS.find((o) => o.value === searchType) ?? SEARCH_OPTIONS[0];

  // Pagination for recipes
  const totalFoodItems = recipes?.length ?? 0;
  const totalFoodPages = Math.max(1, Math.ceil(totalFoodItems / PAGE_SIZE));
  const paginatedRecipes = (recipes ?? []).slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Pagination for drinks
  const totalDrinkItems = drinks?.length ?? 0;
  const totalDrinkPages = Math.max(1, Math.ceil(totalDrinkItems / PAGE_SIZE));
  const paginatedDrinks = (drinks ?? []).slice(
    (drinksPage - 1) * PAGE_SIZE,
    drinksPage * PAGE_SIZE
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 py-8 sm:p-6">
      {/* Page Title & Navigation Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Explore Recipes & Drinks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Search thousands of meals, cuisines, and non-alcoholic mocktails with real-time instant search.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/my-recipes">
            <Button variant="outline" className="gap-2 shadow-2xs">
              <ChefHat className="size-4 text-primary" />
              <span>My Custom Recipes</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Catalog Selector: Food Meals vs Mocktails / TheCocktailDB */}
      <div className="flex items-center gap-2 border-b pb-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab("food");
            setQuery("");
          }}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
            activeTab === "food"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <UtensilsCrossed className="size-4" />
          <span>Food Recipes (TheMealDB)</span>
          {recipes && (
            <span className="text-xs bg-background/20 px-1.5 py-0.2 rounded-full">
              {totalFoodItems}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("drinks");
            setQuery("");
          }}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
            activeTab === "drinks"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <GlassWater className="size-4" />
          <span>Mocktails & Beverages (TheCocktailDB)</span>
          {drinks && (
            <span className="text-xs bg-background/20 px-1.5 py-0.2 rounded-full">
              {totalDrinkItems}
            </span>
          )}
        </button>
      </div>

      {/* Instant Search Bar Card */}
      <Card className="border-border/80 shadow-2xs">
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            {activeTab === "food" && (
              <div className="w-full sm:w-48 space-y-1.5">
                <Label htmlFor="search-type" className="text-xs font-semibold text-muted-foreground">
                  Search By
                </Label>
                <Select
                  value={searchType}
                  onValueChange={(val) => {
                    if (val) {
                      setSearchType(val as SearchType);
                      setSelectedChip("");
                    }
                  }}
                >
                  <SelectTrigger id="search-type" className="w-full">
                    <SelectValue placeholder="Search type" />
                  </SelectTrigger>
                  <SelectContent>
                    {SEARCH_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex-1 space-y-1.5">
              <Label htmlFor="search-input" className="text-xs font-semibold text-muted-foreground">
                {activeTab === "food" ? "Search Recipes (Automatic as you type)" : "Search Drinks & Mocktails"}
              </Label>
              <div className="relative">
                <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="search-input"
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (e.target.value.trim()) {
                      setSelectedChip("");
                    }
                  }}
                  placeholder={
                    activeTab === "food"
                      ? `${currentOption.placeholder} (no button click needed)`
                      : "e.g. Punch, Lime, Apple, Mojito, Shake..."
                  }
                  className="pl-9"
                />
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (activeTab === "food") {
                  executeFoodSearch(query, searchType, selectedChip, matchDiet);
                } else {
                  fetchDrinks(query);
                }
              }}
              disabled={loading || drinksLoading}
              className="gap-2 sm:self-end"
            >
              {loading || drinksLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-4 text-amber-500" />
                  <span>Instant Match</span>
                </>
              )}
            </Button>
          </div>

          {/* One-Click Direct Cuisine & Category Chips (Food tab) */}
          {activeTab === "food" && (
            <div className="space-y-1.5 pt-1">
              <span className="text-xs text-muted-foreground font-medium">Quick Cuisines & Categories:</span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FILTERS.map((chip) => {
                  const isSelected = selectedChip === chip.label;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => handleChipClick(chip)}
                      className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary font-semibold shadow-2xs scale-105"
                          : "bg-muted/50 hover:bg-muted text-foreground border-border/60 hover:border-foreground/30"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Diet filter toggle */}
          {activeTab === "food" && userDiet && (
            <div className="mt-2 pt-3 border-t flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={matchDiet}
                  onCheckedChange={(checked) => setMatchDiet(Boolean(checked))}
                />
                <span className="font-medium text-foreground flex items-center gap-1">
                  <Salad className="size-3.5 text-green-600" />
                  Match my diet preference ({userDiet})
                </span>
              </label>
              <p className="text-[11px] text-muted-foreground">
                Matches ingredients against allergens & diet profile.
              </p>
            </div>
          )}

          {filterInfo && (
            <div className="text-xs text-muted-foreground bg-muted/40 p-2 rounded flex items-center gap-1.5">
              <Info className="size-3.5 text-primary" />
              <span>{filterInfo}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Error Notice */}
      {error && (
        <div
          className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="size-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to load recipes</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* ================= FOOD TAB CONTENT ================= */}
      {activeTab === "food" && (
        <>
          {loading && recipes === null && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="size-8 animate-spin text-primary mb-3" />
              <p className="text-sm font-medium text-foreground">Loading recipes...</p>
              <p className="text-xs text-muted-foreground mt-0.5">Fetching from culinary database</p>
            </div>
          )}

          {recipes !== null && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-3">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <span>Recipes</span>
                  {totalFoodItems > 0 && (
                    <span className="text-xs font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                      {totalFoodItems} found
                    </span>
                  )}
                  {selectedChip && selectedChip !== "All Recipes" && (
                    <Badge variant="outline" className="text-xs">
                      {selectedChip}
                    </Badge>
                  )}
                </h2>
                {totalFoodPages > 1 && (
                  <p className="text-xs text-muted-foreground">
                    Showing{" "}
                    <span className="font-medium text-foreground">
                      {Math.min(totalFoodItems, (currentPage - 1) * PAGE_SIZE + 1)}
                    </span>
                    –
                    <span className="font-medium text-foreground">
                      {Math.min(totalFoodItems, currentPage * PAGE_SIZE)}
                    </span>{" "}
                    of <span className="font-medium text-foreground">{totalFoodItems}</span>
                  </p>
                )}
              </div>

              {recipes.length === 0 ? (
                <Card className="border-dashed p-8 text-center">
                  <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
                    <UtensilsCrossed className="size-6 text-muted-foreground" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">No recipes found</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try typing a different keyword or click one of the cuisine chips above (e.g. Filipino, Italian, Seafood).
                  </p>
                </Card>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {paginatedRecipes.map((item) => {
                      const isCompletedInPlan = completedRecipeIds.includes(item.id);

                      return (
                      <Card
                        key={item.id}
                        className={`flex flex-col overflow-hidden transition-all hover:shadow-md border-border/80 group ${
                          isCompletedInPlan ? "ring-1 ring-emerald-500/40 border-emerald-500/30" : ""
                        }`}
                      >
                        {item.image ? (
                          <div className="relative aspect-video w-full overflow-hidden bg-muted">
                            <Image
                              src={item.image}
                              alt={item.title}
                              fill
                              sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                              className="object-cover transition-transform group-hover:scale-105 duration-300"
                              unoptimized
                            />
                            {/* Completion indicator: only when in current weekly plan & all grocery checked */}
                            {isCompletedInPlan && (
                              <div className="absolute top-2.5 left-2.5 z-10">
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-background/95 backdrop-blur-xs px-2 py-0.5 rounded-full border border-emerald-500/40 shadow-xs">
                                  <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                                  <span>Ready to cook</span>
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="relative flex aspect-video w-full items-center justify-center bg-muted text-muted-foreground">
                            <UtensilsCrossed className="size-8" />
                            {isCompletedInPlan && (
                              <div className="absolute top-2.5 left-2.5 z-10">
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-background/95 backdrop-blur-xs px-2 py-0.5 rounded-full border border-emerald-500/40 shadow-xs">
                                  <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                                  <span>Ready to cook</span>
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                        <CardHeader className="flex-1 p-4 pb-2">
                          <CardTitle className="line-clamp-2 text-base font-semibold">
                            {item.title}
                          </CardTitle>
                          {(item.category || item.area) && (
                            <CardDescription className="text-xs">
                              {[item.category, item.area].filter(Boolean).join(" • ")}
                            </CardDescription>
                          )}
                        </CardHeader>
                        <CardFooter className="flex items-center gap-1.5 p-4 pt-2">
                          <Link href={`/recipes/${item.id}`} className="flex-1 min-w-0">
                            <Button variant="outline" size="sm" className="w-full justify-between gap-1 text-xs">
                              <span className="truncate">View</span>
                              <ArrowRight className="size-3.5 shrink-0" />
                            </Button>
                          </Link>
                          <AddToPlanDialog
                            recipeId={item.id}
                            recipeTitle={item.title}
                            trigger={
                              <Button
                                variant="outline"
                                size="icon-sm"
                                title="Add to meal plan"
                                aria-label={`Add ${item.title} to meal plan`}
                              >
                                <CalendarPlus className="size-3.5 text-primary" />
                              </Button>
                            }
                          />
                          <FavoriteButton
                            recipeId={item.id}
                            title={item.title}
                            image={item.image}
                            initialFavorite={favoriteIds.has(item.id)}
                            onToggle={(isFav) => {
                              setFavoriteIds((prev) => {
                                const next = new Set(prev);
                                if (isFav) next.add(item.id);
                                else next.delete(item.id);
                                return next;
                              });
                            }}
                            size="icon-sm"
                            variant="ghost"
                          />
                        </CardFooter>
                      </Card>
                    );
                  })}
                  </div>

                  {/* Food Pagination Controls */}
                  {totalFoodPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t mt-4">
                      <p className="text-xs text-muted-foreground order-2 sm:order-1">
                        Page <span className="font-semibold text-foreground">{currentPage}</span> of{" "}
                        <span className="font-semibold text-foreground">{totalFoodPages}</span> ({totalFoodItems} recipes)
                      </p>

                      <div className="flex items-center gap-1.5 order-1 sm:order-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={currentPage <= 1}
                          onClick={() => {
                            setCurrentPage((p) => Math.max(1, p - 1));
                            window.scrollTo({ top: 300, behavior: "smooth" });
                          }}
                          className="gap-1 text-xs h-8"
                        >
                          <ChevronLeft className="size-4" />
                          <span>Previous</span>
                        </Button>

                        <div className="flex items-center gap-1">
                          {Array.from({ length: totalFoodPages }, (_, i) => i + 1)
                            .filter((p) => p === 1 || p === totalFoodPages || Math.abs(p - currentPage) <= 1)
                            .map((page, idx, arr) => (
                              <div key={page} className="flex items-center">
                                {idx > 0 && page - arr[idx - 1] > 1 && (
                                  <span className="px-1 text-xs text-muted-foreground">…</span>
                                )}
                                <Button
                                  variant={page === currentPage ? "default" : "outline"}
                                  size="sm"
                                  className="size-8 p-0 text-xs"
                                  onClick={() => {
                                    setCurrentPage(page);
                                    window.scrollTo({ top: 300, behavior: "smooth" });
                                  }}
                                >
                                  {page}
                                </Button>
                              </div>
                            ))}
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          disabled={currentPage >= totalFoodPages}
                          onClick={() => {
                            setCurrentPage((p) => Math.min(totalFoodPages, p + 1));
                            window.scrollTo({ top: 300, behavior: "smooth" });
                          }}
                          className="gap-1 text-xs h-8"
                        >
                          <span>Next</span>
                          <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* ================= DRINKS TAB CONTENT (TheCocktailDB) ================= */}
      {activeTab === "drinks" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-3">
            <div>
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <GlassWater className="size-5 text-blue-500" />
                <span>Non-Alcoholic Mocktails & Refreshments</span>
                {totalDrinkItems > 0 && (
                  <span className="text-xs font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {totalDrinkItems} available
                  </span>
                )}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Served directly from TheCocktailDB API — perfect meal pairings without alcohol.
              </p>
            </div>
            {totalDrinkPages > 1 && (
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                <span className="font-medium text-foreground">
                  {Math.min(totalDrinkItems, (drinksPage - 1) * PAGE_SIZE + 1)}
                </span>
                –
                <span className="font-medium text-foreground">
                  {Math.min(totalDrinkItems, drinksPage * PAGE_SIZE)}
                </span>{" "}
                of <span className="font-medium text-foreground">{totalDrinkItems}</span>
              </p>
            )}
          </div>

          {drinksLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="size-8 animate-spin text-primary mb-3" />
              <p className="text-sm font-medium text-foreground">Fetching beverages from TheCocktailDB...</p>
            </div>
          ) : !drinks || drinks.length === 0 ? (
            <Card className="border-dashed p-8 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
                <GlassWater className="size-6 text-muted-foreground" />
              </div>
              <h3 className="mt-4 text-base font-semibold">No beverages found</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Try searching for drinks like &quot;apple&quot;, &quot;lemon&quot;, &quot;tea&quot;, or &quot;punch&quot;.
              </p>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {paginatedDrinks.map((drink) => (
                  <Card
                    key={drink.id}
                    className="flex flex-col overflow-hidden transition-all hover:shadow-md border-border/80 group"
                  >
                    {drink.image ? (
                      <div className="relative aspect-video w-full overflow-hidden bg-muted">
                        <Image
                          src={drink.image}
                          alt={drink.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-cover transition-transform group-hover:scale-105 duration-300"
                          unoptimized
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center bg-muted text-muted-foreground">
                        <GlassWater className="size-8" />
                      </div>
                    )}
                    <CardHeader className="flex-1 p-4 pb-2">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <Badge variant="outline" className="text-[10px] text-blue-600 border-blue-200 bg-blue-50/50">
                          Non-Alcoholic
                        </Badge>
                        {drink.glass && (
                          <span className="text-[10px] text-muted-foreground truncate">{drink.glass}</span>
                        )}
                      </div>
                      <CardTitle className="line-clamp-2 text-base font-semibold">
                        {drink.name}
                      </CardTitle>
                    </CardHeader>
                    <CardFooter className="flex items-center gap-1.5 p-4 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenDrinkDetail(drink)}
                        className="flex-1 justify-between gap-1 text-xs"
                      >
                        <span>View Prep</span>
                        <ArrowRight className="size-3.5 shrink-0" />
                      </Button>
                      <AddToPlanDialog
                        recipeId={`drink-${drink.id}`}
                        recipeTitle={drink.name}
                        trigger={
                          <Button
                            variant="outline"
                            size="icon-sm"
                            title="Add to meal plan"
                            aria-label={`Add ${drink.name} to meal plan`}
                          >
                            <CalendarPlus className="size-3.5 text-primary" />
                          </Button>
                        }
                      />
                    </CardFooter>
                  </Card>
                ))}
              </div>

              {/* Drinks Pagination Controls */}
              {totalDrinkPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t mt-4">
                  <p className="text-xs text-muted-foreground order-2 sm:order-1">
                    Page <span className="font-semibold text-foreground">{drinksPage}</span> of{" "}
                    <span className="font-semibold text-foreground">{totalDrinkPages}</span> ({totalDrinkItems} drinks)
                  </p>

                  <div className="flex items-center gap-1.5 order-1 sm:order-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={drinksPage <= 1}
                      onClick={() => {
                        setDrinksPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 300, behavior: "smooth" });
                      }}
                      className="gap-1 text-xs h-8"
                    >
                      <ChevronLeft className="size-4" />
                      <span>Previous</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={drinksPage >= totalDrinkPages}
                      onClick={() => {
                        setDrinksPage((p) => Math.min(totalDrinkPages, p + 1));
                        window.scrollTo({ top: 300, behavior: "smooth" });
                      }}
                      className="gap-1 text-xs h-8"
                    >
                      <span>Next</span>
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Drink Details Dialog */}
      <Dialog open={viewingDrink !== null} onOpenChange={(o) => !o && setViewingDrink(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GlassWater className="size-5 text-blue-500" />
              <span>{viewingDrink?.name}</span>
            </DialogTitle>
            <DialogDescription>
              {viewingDrink?.category || "Non-Alcoholic Beverage"} • {viewingDrink?.glass || "Highball glass"}
            </DialogDescription>
          </DialogHeader>

          {drinkDetailLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-4 py-2">
              {viewingDrink?.image && (
                <div className="relative aspect-video w-full rounded-lg overflow-hidden border">
                  <Image
                    src={viewingDrink.image}
                    alt={viewingDrink.name}
                    fill
                    sizes="400px"
                    className="object-cover"
                    unoptimized
                  />
                </div>
              )}

              {viewingDrink?.instructions ? (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase">Preparation</Label>
                  <p className="text-sm text-foreground bg-muted/40 p-3 rounded-lg leading-relaxed whitespace-pre-line">
                    {viewingDrink.instructions}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Mix fresh ingredients with ice and garnish as desired.
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <AddToPlanDialog
                  recipeId={`drink-${viewingDrink?.id}`}
                  recipeTitle={viewingDrink?.name || "Drink"}
                  onSuccess={() => setViewingDrink(null)}
                  trigger={
                    <Button size="sm" className="gap-2">
                      <CalendarPlus className="size-4" />
                      <span>Add to Planner</span>
                    </Button>
                  }
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
