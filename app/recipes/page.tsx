"use client";

import { useEffect, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
} from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";

type RecipeItem = {
  id: string;
  title: string;
  image: string | null;
  category?: string | null;
  area?: string | null;
};

type SearchType = "q" | "category" | "area" | "ingredient";

const SEARCH_OPTIONS: { value: SearchType; label: string; placeholder: string }[] = [
  { value: "q", label: "Keyword", placeholder: "e.g. Curry, Pie, Soup..." },
  { value: "category", label: "Category", placeholder: "e.g. Seafood, Beef, Dessert, Pasta..." },
  { value: "area", label: "Cuisine / Area", placeholder: "e.g. Italian, Mexican, Filipino, Japanese..." },
  { value: "ingredient", label: "Main Ingredient", placeholder: "e.g. Chicken, Tomato, Egg, Salmon..." },
];

const PAGE_SIZE = 12;

export default function RecipesPage() {
  const [searchType, setSearchType] = useState<SearchType>("q");
  const [query, setQuery] = useState("");
  const [recipes, setRecipes] = useState<RecipeItem[] | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userDiet, setUserDiet] = useState<string | null>(null);
  const [matchDiet, setMatchDiet] = useState(false);
  const [filterInfo, setFilterInfo] = useState<string | null>(null);

  // Automatically load default recipes, user dietary preference, and favorite IDs on mount
  useEffect(() => {
    let active = true;

    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const [recipeRes, profileRes, favRes] = await Promise.all([
          fetch("/api/v1/recipes"),
          fetch("/api/v1/profile").catch(() => null),
          fetch("/api/v1/favorites").catch(() => null),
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

  const currentOption = SEARCH_OPTIONS.find((o) => o.value === searchType) ?? SEARCH_OPTIONS[0];

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setFilterInfo(null);
    setCurrentPage(1);

    try {
      const dietQuery = matchDiet ? "&diet=profile" : "";
      const res = await fetch(`/api/v1/recipes?${searchType}=${encodeURIComponent(trimmed)}${dietQuery}`);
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
  }

  // Pagination calculations
  const totalItems = recipes?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const paginatedRecipes = (recipes ?? []).slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Search Recipes</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Explore thousands of recipes by keyword, category, cuisine, or main ingredient via TheMealDB.
          </p>
        </div>
        <Link href="/my-recipes">
          <Button variant="outline" className="gap-2 self-start sm:self-auto shadow-2xs">
            <ChefHat className="size-4 text-primary" />
            <span>My Custom Recipes</span>
          </Button>
        </Link>
      </div>

      {/* Search Bar Card */}
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full sm:w-48 space-y-1.5">
              <Label htmlFor="search-type">Search By</Label>
              <Select
                value={searchType}
                onValueChange={(val) => {
                  if (val) setSearchType(val as SearchType);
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

            <div className="flex-1 space-y-1.5">
              <Label htmlFor="search-input">Search Term</Label>
              <Input
                id="search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={currentOption.placeholder}
                required
              />
            </div>

            <Button type="submit" disabled={loading} className="gap-2 sm:self-end">
              {loading ? (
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

          {/* Diet filter toggle (FR-11) */}
          {userDiet && (
            <div className="mt-3 pt-3 border-t flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={matchDiet}
                  onCheckedChange={(checked) => setMatchDiet(Boolean(checked))}
                />
                <span className="font-medium text-foreground flex items-center gap-1">
                  <Salad className="size-3.5 text-green-600" />
                  Match my diet ({userDiet})
                </span>
              </label>
              <p className="text-[11px] text-muted-foreground">
                Based on ingredient names. Always check the label.
              </p>
            </div>
          )}

          {filterInfo && (
            <div className="mt-2 text-xs text-muted-foreground bg-muted/40 p-2 rounded">
              {filterInfo}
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

      {/* Loading state indicator on initial load */}
      {loading && recipes === null && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Loader2 className="size-8 animate-spin text-primary mb-3" />
          <p className="text-sm font-medium text-foreground">Loading featured recipes...</p>
          <p className="text-xs text-muted-foreground mt-0.5">Fetching from culinary database</p>
        </div>
      )}

      {/* Results Grid */}
      {recipes !== null && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-3">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <span>Recipes</span>
              {totalItems > 0 && (
                <span className="text-xs font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  {totalItems} total
                </span>
              )}
            </h2>
            {totalPages > 1 && (
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                <span className="font-medium text-foreground">
                  {Math.min(totalItems, (currentPage - 1) * PAGE_SIZE + 1)}
                </span>
                –
                <span className="font-medium text-foreground">
                  {Math.min(totalItems, currentPage * PAGE_SIZE)}
                </span>{" "}
                of <span className="font-medium text-foreground">{totalItems}</span>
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
                Try searching with a different search term or search type.
              </p>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {paginatedRecipes.map((item) => (
                  <Card key={item.id} className="flex flex-col overflow-hidden transition-all hover:shadow-md border-border/80">
                    {item.image ? (
                      <div className="relative aspect-video w-full overflow-hidden bg-muted">
                        <Image
                          src={item.image}
                          alt={item.title}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-cover transition-transform hover:scale-105 duration-300"
                          unoptimized
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center bg-muted text-muted-foreground">
                        <UtensilsCrossed className="size-8" />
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
                ))}
              </div>

              {/* Pagination Controls & Indicator */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t mt-4">
                  <p className="text-xs text-muted-foreground order-2 sm:order-1">
                    Page <span className="font-semibold text-foreground">{currentPage}</span> of{" "}
                    <span className="font-semibold text-foreground">{totalPages}</span> ({totalItems} items total)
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
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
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
                      disabled={currentPage >= totalPages}
                      onClick={() => {
                        setCurrentPage((p) => Math.min(totalPages, p + 1));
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
    </main>
  );
}
