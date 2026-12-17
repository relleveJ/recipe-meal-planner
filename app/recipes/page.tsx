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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Loader2,
  UtensilsCrossed,
  AlertCircle,
  ArrowRight,
  Salad,
  CalendarPlus,
  ChefHat,
  GlassWater,
  Info,
  CheckCircle2,
  LayoutGrid,
  Globe,
  Utensils,
  X,
} from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";
import { DrinkDetailDialog, useDrinkDetail } from "@/components/drink-detail-dialog";
import { PaginationControls } from "@/components/pagination-controls";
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

type SearchType = "q" | "ingredient" | "category" | "area";

const SEARCH_MODES: {
  value: SearchType;
  label: string;
  placeholder: string;
  icon: typeof Search;
  suggestions?: readonly string[];
}[] = [
  {
    value: "q",
    label: "Keyword",
    placeholder: "Search by dish name, e.g. Adobo, Curry, Tacos...",
    icon: Search,
  },
  {
    value: "ingredient",
    label: "Ingredient",
    placeholder: "Search by main ingredient, e.g. Chicken, Salmon, Egg...",
    icon: Utensils,
    suggestions: ["Chicken", "Beef", "Salmon", "Egg", "Tomato", "Rice"],
  },
  {
    value: "category",
    label: "Category",
    placeholder: "Select a category below or type e.g. Seafood, Pasta...",
    icon: LayoutGrid,
    suggestions: [
      "Beef",
      "Breakfast",
      "Chicken",
      "Dessert",
      "Lamb",
      "Pasta",
      "Pork",
      "Seafood",
      "Vegan",
      "Vegetarian",
    ],
  },
  {
    value: "area",
    label: "Cuisine",
    placeholder: "Select a cuisine below or type e.g. Filipino, Italian...",
    icon: Globe,
    suggestions: [
      "American",
      "Chinese",
      "Filipino",
      "French",
      "Indian",
      "Italian",
      "Japanese",
      "Mexican",
      "Spanish",
      "Thai",
    ],
  },
];

const PAGE_SIZE = 12;

export default function RecipesPage() {
  const [activeTab, setActiveTab] = useState<"food" | "drinks">("food");
  const [searchType, setSearchType] = useState<SearchType>("q");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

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

  // Drinks state
  const [drinks, setDrinks] = useState<DrinkItem[] | null>(null);
  const [drinksLoading, setDrinksLoading] = useState(false);
  const [drinksPage, setDrinksPage] = useState(1);
  const {
    viewingDrink,
    loading: drinkDetailLoading,
    openDrink: handleOpenDrinkDetail,
    closeDrink,
  } = useDrinkDetail();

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
          const ids = new Set<string>(
            (favData.favorites ?? []).map((f: { recipe_id: string }) => f.recipe_id)
          );
          setFavoriteIds(ids);
        }

        if (groceryRes && groceryRes.ok) {
          const gData = await groceryRes.json();
          setCompletedRecipeIds(gData.completedRecipeIds ?? []);
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Failed to load recipes";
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
  const executeFoodSearch = useCallback(
    async (searchTerm: string, stype: SearchType, dietFilter: boolean) => {
      setLoading(true);
      setError(null);
      setFilterInfo(null);
      setCurrentPage(1);

      try {
        const dietQuery = dietFilter ? "&diet=profile" : "";
        const trimmed = searchTerm.trim();
        const url = trimmed
          ? `/api/v1/recipes?${stype}=${encodeURIComponent(trimmed)}${dietQuery}`
          : `/api/v1/recipes${dietQuery ? `?${dietQuery.slice(1)}` : ""}`;

        const res = await fetch(url);
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error?.message || "Failed to fetch recipes");
        }

        setRecipes(data.recipes ?? []);
        if (data.diet && data.checked !== undefined) {
          setFilterInfo(`Filtered for ${data.diet} diet (${data.checked} checked)`);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Recipes are temporarily unavailable";
        setError(msg);
        setRecipes([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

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
        executeFoodSearch(debouncedQuery, searchType, matchDiet);
      }
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [debouncedQuery, searchType, matchDiet, activeTab, executeFoodSearch]);

  function handleModeChange(nextMode: SearchType) {
    setSearchType(nextMode);
    setQuery("");
    setDebouncedQuery("");
  }

  function handleSuggestionPick(value: string) {
    setQuery(value);
    setDebouncedQuery(value);
    executeFoodSearch(value, searchType, matchDiet);
  }

  function handleClearSearch() {
    setQuery("");
    setDebouncedQuery("");
    setSearchType("q");
    executeFoodSearch("", "q", matchDiet);
  }

  const currentMode = SEARCH_MODES.find((m) => m.value === searchType) ?? SEARCH_MODES[0];

  // Pagination for recipes
  const totalFoodItems = recipes?.length ?? 0;
  const paginatedRecipes = (recipes ?? []).slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Pagination for drinks
  const totalDrinkItems = drinks?.length ?? 0;
  const paginatedDrinks = (drinks ?? []).slice(
    (drinksPage - 1) * PAGE_SIZE,
    drinksPage * PAGE_SIZE
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 py-8 sm:p-6">
      {/* Page Title & Navigation Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Explore Recipes &amp; Drinks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Discover meals, cuisines, and non-alcoholic drinks for your weekly plan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/my-recipes">
            <Button variant="outline" className="group gap-2 shadow-2xs hover:border-primary/40 hover:bg-primary/5">
              <ChefHat className="size-4 text-primary transition-transform duration-200 group-hover:scale-110" />
              <span>My Custom Recipes</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Catalog Selector */}
      <div className="flex flex-wrap items-center gap-2 border-b pb-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab("food");
            setQuery("");
          }}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer transition-all duration-200 ${
            activeTab === "food"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <UtensilsCrossed className="size-4" />
          <span>Food Recipes</span>
          {recipes && (
            <span
              className={`text-xs px-1.5 py-0.5 rounded-full ${
                activeTab === "food" ? "bg-background/20" : "bg-muted"
              }`}
            >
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
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer transition-all duration-200 ${
            activeTab === "drinks"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <GlassWater className="size-4" />
          <span>Mocktails &amp; Beverages</span>
          {drinks && (
            <span
              className={`text-xs px-1.5 py-0.5 rounded-full ${
                activeTab === "drinks" ? "bg-background/20" : "bg-muted"
              }`}
            >
              {totalDrinkItems}
            </span>
          )}
        </button>
      </div>

      {/* Improved Search & Filter Card */}
      <Card className="border-border/80 shadow-2xs">
        <CardContent className="pt-5 space-y-4">
          {activeTab === "food" && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground mr-1">
                  Search By:
                </span>
                {SEARCH_MODES.map((mode) => {
                  const Icon = mode.icon;
                  const isActive = searchType === mode.value;
                  return (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() => handleModeChange(mode.value)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-all duration-200 ${
                        isActive
                          ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                          : "bg-muted/40 text-muted-foreground border-border/70 hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {(query.trim() || searchType !== "q") && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleClearSearch}
                  className="self-start sm:self-auto gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                  <span>Reset</span>
                </Button>
              )}
            </div>
          )}

          {/* Search Input Row */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (activeTab === "food") {
                executeFoodSearch(query, searchType, matchDiet);
              } else {
                fetchDrinks(query);
              }
            }}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                id="search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  activeTab === "food"
                    ? currentMode.placeholder
                    : "Search drinks, e.g. Punch, Lime, Apple, Mojito..."
                }
                aria-label={activeTab === "food" ? `Search by ${currentMode.label}` : "Search drinks"}
                className="pl-9 pr-8 h-9"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search text"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <Button
              type="submit"
              disabled={loading || drinksLoading}
              className="gap-2 h-9 px-4 shrink-0"
            >
              {loading || drinksLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="size-4" />
                  <span>Search</span>
                </>
              )}
            </Button>
          </form>

          {/* Context-Specific Suggestions for Ingredient, Category, or Cuisine */}
          {activeTab === "food" && currentMode.suggestions && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 animate-in fade-in duration-200">
              <span className="text-[11px] font-medium text-muted-foreground mr-1">
                {currentMode.label} options:
              </span>
              {currentMode.suggestions.map((option) => {
                const isSelected = query.trim().toLowerCase() === option.toLowerCase();
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSuggestionPick(option)}
                    className={`text-xs px-2.5 py-1 rounded-full border cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary font-semibold shadow-2xs"
                        : "bg-muted/40 hover:bg-muted text-foreground border-border/70 hover:border-primary/40 hover:-translate-y-px"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          )}

          {/* Diet filter toggle */}
          {activeTab === "food" && userDiet && (
            <div className="pt-3 border-t flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <Checkbox
                  checked={matchDiet}
                  onCheckedChange={(checked) => setMatchDiet(Boolean(checked))}
                />
                <span className="font-medium text-foreground flex items-center gap-1.5">
                  <Salad className="size-3.5 text-green-600" />
                  <span>Match my dietary preference ({userDiet})</span>
                </span>
              </label>
            </div>
          )}

          {filterInfo && (
            <div className="text-xs text-muted-foreground bg-muted/40 px-2.5 py-1.5 rounded-md flex items-center gap-1.5">
              <Info className="size-3.5 text-primary shrink-0" />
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
            </div>
          )}

          {recipes !== null && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <span>Recipes</span>
                  {totalFoodItems > 0 && (
                    <Badge variant="secondary" className="text-xs font-medium">
                      {totalFoodItems} found
                    </Badge>
                  )}
                  {query.trim() && (
                    <Badge variant="outline" className="text-xs">
                      {currentMode.label}: {query.trim()}
                    </Badge>
                  )}
                </h2>
              </div>

              {recipes.length === 0 ? (
                <Card className="border-dashed p-8 text-center">
                  <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
                    <UtensilsCrossed className="size-6 text-muted-foreground" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">No recipes found</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try another keyword or switch Search By mode above.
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
                          className={`flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/30 border-border/80 group ${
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
                                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                                unoptimized
                              />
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
                            <CardTitle className="line-clamp-2 text-base font-semibold transition-colors group-hover:text-primary">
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
                              <Button
                                variant="outline"
                                size="sm"
                                className="group/btn w-full justify-between gap-1 text-xs hover:border-primary/40 hover:bg-primary/5"
                              >
                                <span className="truncate">View</span>
                                <ArrowRight className="size-3.5 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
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
                                  className="hover:border-primary/40 hover:bg-primary/5"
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

                  <PaginationControls
                    currentPage={currentPage}
                    totalItems={totalFoodItems}
                    pageSize={PAGE_SIZE}
                    itemLabel="recipes"
                    onPageChange={setCurrentPage}
                    scrollToTop={240}
                  />
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* ================= DRINKS TAB CONTENT ================= */}
      {activeTab === "drinks" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <GlassWater className="size-5 text-blue-500" />
              <span>Non-Alcoholic Mocktails &amp; Refreshments</span>
              {totalDrinkItems > 0 && (
                <Badge variant="secondary" className="text-xs font-medium">
                  {totalDrinkItems} available
                </Badge>
              )}
            </h2>
          </div>

          {drinksLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="size-8 animate-spin text-primary mb-3" />
              <p className="text-sm font-medium text-foreground">Loading beverages...</p>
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
                    className="flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/30 border-border/80 group"
                  >
                    {drink.image ? (
                      <div className="relative aspect-video w-full overflow-hidden bg-muted">
                        <Image
                          src={drink.image}
                          alt={drink.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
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
                        <Badge variant="outline" className="text-[10px] text-blue-600 dark:text-blue-400 border-blue-500/30 bg-blue-500/10">
                          Non-Alcoholic
                        </Badge>
                        {drink.glass && (
                          <span className="text-[10px] text-muted-foreground truncate">{drink.glass}</span>
                        )}
                      </div>
                      <CardTitle className="line-clamp-2 text-base font-semibold transition-colors group-hover:text-primary">
                        {drink.name}
                      </CardTitle>
                    </CardHeader>
                    <CardFooter className="flex items-center gap-1.5 p-4 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenDrinkDetail(drink)}
                        className="group/btn flex-1 justify-between gap-1 text-xs hover:border-primary/40 hover:bg-primary/5"
                      >
                        <span>View Prep</span>
                        <ArrowRight className="size-3.5 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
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
                            className="hover:border-primary/40 hover:bg-primary/5"
                          >
                            <CalendarPlus className="size-3.5 text-primary" />
                          </Button>
                        }
                      />
                    </CardFooter>
                  </Card>
                ))}
              </div>

              <PaginationControls
                currentPage={drinksPage}
                totalItems={totalDrinkItems}
                pageSize={PAGE_SIZE}
                itemLabel="drinks"
                onPageChange={setDrinksPage}
                scrollToTop={240}
              />
            </>
          )}
        </div>
      )}

      <DrinkDetailDialog
        drink={viewingDrink}
        loading={drinkDetailLoading}
        onClose={closeDrink}
      />
    </main>
  );
}
