"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CalendarPlus, Loader2, Search, Utensils, ChefHat, Heart } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ServingSelector } from "@/components/serving-selector";
import {
  DEFAULT_BASE_SERVINGS,
  clampServings,
  formatServingNumber,
  validateServingsInput,
} from "@/lib/serving-scale";

type RecipeChoice = {
  id: string;
  title: string;
  image?: string | null;
};

type IngredientPreview = {
  name: string;
  measure: string;
};

type AddToPlanDialogProps = {
  recipeId?: string;
  recipeTitle?: string;
  recipeImage?: string | null;
  defaultDate?: string;
  defaultSlot?: "breakfast" | "lunch" | "dinner" | "snack";
  defaultServings?: number;
  baseServings?: number;
  ingredients?: IngredientPreview[];
  onSuccess?: () => void;
  trigger?: React.ReactNode;
};

const SLOTS = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
] as const;

function RecipeThumb({ image, title }: { image?: string | null; title: string }) {
  return (
    <div className="relative size-9 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
      {image ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={image}
          alt={title}
          className="size-full object-cover"
          loading="lazy"
          onError={(e) => {
            (e.currentTarget as HTMLElement).style.display = "none";
          }}
        />
      ) : null}
      <Utensils className="size-4 text-muted-foreground/50 absolute -z-10" />
    </div>
  );
}

export function AddToPlanDialog({
  recipeId: fixedRecipeId,
  recipeTitle: fixedRecipeTitle,
  recipeImage: fixedRecipeImage,
  defaultDate,
  defaultSlot = "dinner",
  defaultServings = 1,
  baseServings: fixedBaseServings,
  ingredients: fixedIngredients,
  onSuccess,
  trigger,
}: AddToPlanDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Search state (only when recipe is not pre-selected)
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<RecipeChoice[]>([]);
  const [searching, setSearching] = useState(false);
  const [ownRecipes, setOwnRecipes] = useState<RecipeChoice[]>([]);
  const [loadingOwn, setLoadingOwn] = useState(false);
  const [ownLoaded, setOwnLoaded] = useState(false);
  const [favoriteRecipes, setFavoriteRecipes] = useState<RecipeChoice[]>([]);
  const [loadingFavs, setLoadingFavs] = useState(false);
  const [favsLoaded, setFavsLoaded] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeChoice | null>(
    fixedRecipeId && fixedRecipeTitle
      ? { id: fixedRecipeId, title: fixedRecipeTitle, image: fixedRecipeImage ?? null }
      : null
  );

  async function loadFavoriteRecipes() {
    if (favsLoaded) return;
    setLoadingFavs(true);
    try {
      const res = await fetch("/api/v1/favorites");
      if (res.ok) {
        const data = await res.json();
        setFavoriteRecipes(
          (data.favorites ?? []).map(
            (f: { recipe_id: string; title: string; image?: string | null }) => ({
              id: f.recipe_id,
              title: f.title,
              image: f.image ?? null,
            })
          )
        );
        setFavsLoaded(true);
      }
    } catch {
      // Graceful
    } finally {
      setLoadingFavs(false);
    }
  }

  async function loadOwnRecipes() {
    if (ownLoaded) return;
    setLoadingOwn(true);
    try {
      const res = await fetch("/api/v1/my-recipes");
      if (res.ok) {
        const data = await res.json();
        setOwnRecipes(
          (data.recipes ?? []).map(
            (r: { recipe_id: string; title: string; photo_url?: string | null }) => ({
              id: r.recipe_id,
              title: r.title,
              image: r.photo_url ?? null,
            })
          )
        );
        setOwnLoaded(true);
      }
    } catch {
      // Graceful
    } finally {
      setLoadingOwn(false);
    }
  }

  // Form fields
  const initialServingsStr = formatServingNumber(clampServings(defaultServings || 1));
  const [date, setDate] = useState(defaultDate ?? "");
  const [slot, setSlot] = useState<"breakfast" | "lunch" | "dinner" | "snack">(defaultSlot);
  const [servings, setServings] = useState(initialServingsStr);
  const [submitting, setSubmitting] = useState(false);

  // Cached recipe ingredients for live serving recalculation preview
  const recipeDetailsCache = useRef<
    Map<string, { baseServings: number; ingredients: IngredientPreview[] }>
  >(new Map());
  const [loadedRecipeDetails, setLoadedRecipeDetails] = useState<{
    recipeId: string;
    baseServings: number;
    ingredients: IngredientPreview[];
  } | null>(null);
  const [loadingIngredients, setLoadingIngredients] = useState(false);

  const activeRecipeId = selectedRecipe?.id ?? fixedRecipeId ?? null;

  useEffect(() => {
    if (!open || !activeRecipeId) return;

    if (fixedRecipeId && activeRecipeId === fixedRecipeId && fixedIngredients?.length) {
      recipeDetailsCache.current.set(fixedRecipeId, {
        baseServings: fixedBaseServings ?? DEFAULT_BASE_SERVINGS,
        ingredients: fixedIngredients,
      });
      return;
    }

    const cachedEntry = recipeDetailsCache.current.get(activeRecipeId);
    if (cachedEntry) {
      let active = true;
      Promise.resolve().then(() => {
        if (active) {
          setLoadedRecipeDetails({ recipeId: activeRecipeId, ...cachedEntry });
          setLoadingIngredients(false);
        }
      });
      return () => {
        active = false;
      };
    }

    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingIngredients(true);
    });

    fetch(`/api/v1/recipes/${encodeURIComponent(activeRecipeId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.recipe) return;
        const details = {
          baseServings:
            Number(data.nutrition?.servings) ||
            Number(data.recipe.servings) ||
            DEFAULT_BASE_SERVINGS,
          ingredients: (data.recipe.ingredients ?? []) as IngredientPreview[],
        };
        recipeDetailsCache.current.set(activeRecipeId, details);
        setLoadedRecipeDetails({ recipeId: activeRecipeId, ...details });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingIngredients(false);
      });

    return () => {
      active = false;
    };
  }, [open, activeRecipeId, fixedRecipeId, fixedBaseServings, fixedIngredients]);

  function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen);
    if (isOpen) {
      if (fixedRecipeId && fixedRecipeTitle) {
        setSelectedRecipe({
          id: fixedRecipeId,
          title: fixedRecipeTitle,
          image: fixedRecipeImage ?? null,
        });
      } else {
        setSelectedRecipe(null);
      }
      if (defaultDate) {
        setDate(defaultDate);
      } else {
        const now = new Date();
        setDate(
          `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
        );
      }
      if (defaultSlot) {
        setSlot(defaultSlot);
      }
      setServings(formatServingNumber(clampServings(defaultServings || 1)));
      setSearchQuery("");
      setSearchResults([]);
    }
  }

  async function handleSearch(e?: React.SyntheticEvent) {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/v1/recipes?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Search failed");
      setSearchResults(
        (data.recipes ?? []).map((r: { id: string; title: string; image?: string | null }) => ({
          id: r.id,
          title: r.title,
          image: r.image ?? null,
        }))
      );
    } catch {
      toast.error("Could not find recipes");
    } finally {
      setSearching(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const recipe =
      selectedRecipe ??
      (fixedRecipeId && fixedRecipeTitle
        ? { id: fixedRecipeId, title: fixedRecipeTitle, image: fixedRecipeImage ?? null }
        : null);
    if (!recipe) {
      toast.error("Please select a recipe");
      return;
    }

    const validation = validateServingsInput(servings);
    if (!validation.valid || validation.value === null) {
      toast.error(validation.error || "Servings must be between 1 and 20");
      return;
    }
    const numServings = validation.value;

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      toast.info("Please sign in to plan meals");
      router.push("/login");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/meal-plans/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId: recipe.id,
          recipeTitle: recipe.title,
          date,
          slot,
          servings: numServings,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to add to meal plan");
      }

      toast.success(`Added "${recipe.title}" to ${slot} on ${date}`);
      setOpen(false);
      onSuccess?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to add recipe to plan";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button variant="default" size="sm" className="gap-2">
              <CalendarPlus className="size-4" />
              <span>Add to Plan</span>
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlus className="size-5 text-primary" />
            <span>Add Meal to Planner</span>
          </DialogTitle>
          <DialogDescription>
            Assign a recipe to your weekly plan with day, meal slot, and servings.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 py-2">
          {/* Recipe Selection */}
          {!fixedRecipeId && (
            <div className="space-y-2">
              <Label>Select Recipe</Label>

              {selectedRecipe ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/50 p-2 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RecipeThumb image={selectedRecipe.image} title={selectedRecipe.title} />
                    <span className="font-medium truncate">{selectedRecipe.title}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedRecipe(null)}
                    className="text-xs text-muted-foreground shrink-0"
                  >
                    Change
                  </Button>
                </div>
              ) : (
                <Tabs defaultValue="search" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="search">Search</TabsTrigger>
                    <TabsTrigger value="favs" onClick={loadFavoriteRecipes} className="gap-1.5">
                      <Heart className="size-3.5 text-rose-500" />
                      <span>Favorites</span>
                    </TabsTrigger>
                    <TabsTrigger value="own" onClick={loadOwnRecipes} className="gap-1.5">
                      <ChefHat className="size-3.5" />
                      <span>My Recipes</span>
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="favs" className="space-y-2 pt-2">
                    {loadingFavs ? (
                      <div className="flex items-center justify-center p-4 text-xs text-muted-foreground gap-2">
                        <Loader2 className="size-4 animate-spin" />
                        <span>Loading your favorites...</span>
                      </div>
                    ) : favoriteRecipes.length === 0 ? (
                      <div className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground space-y-1">
                        <p>No favorite recipes saved yet.</p>
                        <p className="text-[11px]">Heart recipes in &quot;Recipes&quot; to pick them quickly here.</p>
                      </div>
                    ) : (
                      <div className="max-h-48 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {favoriteRecipes.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <RecipeThumb image={r.image} title={r.title} />
                              <span className="truncate font-medium">{r.title}</span>
                            </div>
                            <span className="text-primary font-medium shrink-0">Select</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="search" className="space-y-2 pt-2">
                    <div className="flex gap-2">
                      <Input
                        id="search-recipe"
                        type="text"
                        placeholder="e.g. Pasta, Salad..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSearch();
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleSearch()}
                        disabled={searching}
                        className="gap-1.5"
                      >
                        {searching ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Search className="size-4" />
                        )}
                        <span>Find</span>
                      </Button>
                    </div>

                    {searchResults.length > 0 && (
                      <div className="max-h-48 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {searchResults.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <RecipeThumb image={r.image} title={r.title} />
                              <span className="truncate font-medium">{r.title}</span>
                            </div>
                            <span className="text-primary font-medium shrink-0">Select</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="own" className="space-y-2 pt-2">
                    {loadingOwn ? (
                      <div className="flex items-center justify-center p-4 text-xs text-muted-foreground gap-2">
                        <Loader2 className="size-4 animate-spin" />
                        <span>Loading your recipes...</span>
                      </div>
                    ) : ownRecipes.length === 0 ? (
                      <div className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground space-y-1">
                        <p>No custom recipes found.</p>
                        <p className="text-[11px]">Create recipes in &quot;My Recipes&quot; to plan them here.</p>
                      </div>
                    ) : (
                      <div className="max-h-48 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {ownRecipes.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <RecipeThumb image={r.image} title={r.title} />
                              <span className="truncate font-medium">{r.title}</span>
                            </div>
                            <span className="text-primary font-medium shrink-0">Select</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              )}
            </div>
          )}

          {fixedRecipeTitle && (
            <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-2.5 text-sm">
              {fixedRecipeImage !== undefined && (
                <RecipeThumb image={fixedRecipeImage} title={fixedRecipeTitle} />
              )}
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Selected recipe:</p>
                <p className="font-semibold text-foreground truncate mt-0.5">{fixedRecipeTitle}</p>
              </div>
            </div>
          )}

          {/* Date Picker */}
          <div className="space-y-1.5">
            <Label htmlFor="plan-date">Day (YYYY-MM-DD)</Label>
            <Input
              id="plan-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          {/* Slot Selector */}
          <div className="space-y-1.5">
            <Label htmlFor="plan-slot">Meal Slot</Label>
            <Select
              value={slot}
              onValueChange={(val) => {
                if (val) setSlot(val as "breakfast" | "lunch" | "dinner" | "snack");
              }}
            >
              <SelectTrigger id="plan-slot" className="w-full">
                <SelectValue placeholder="Select slot" />
              </SelectTrigger>
              <SelectContent>
                {SLOTS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Servings Selector */}
          {(() => {
            const resolvedDetails =
              fixedRecipeId && activeRecipeId === fixedRecipeId && fixedIngredients?.length
                ? {
                    baseServings: fixedBaseServings ?? DEFAULT_BASE_SERVINGS,
                    ingredients: fixedIngredients,
                  }
                : loadedRecipeDetails?.recipeId === activeRecipeId
                  ? loadedRecipeDetails
                  : undefined;

            return (
              <ServingSelector
                id="plan-servings"
                value={servings}
                onChange={setServings}
                disabled={submitting}
                ingredients={resolvedDetails?.ingredients}
                baseServings={resolvedDetails?.baseServings ?? DEFAULT_BASE_SERVINGS}
                loadingIngredients={Boolean(activeRecipeId) && loadingIngredients && !resolvedDetails}
                showIngredientsPreview={Boolean(activeRecipeId)}
              />
            );
          })()}

          <DialogFooter className="gap-2 sm:gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                submitting ||
                (!selectedRecipe && !fixedRecipeId) ||
                !validateServingsInput(servings).valid
              }
              className="gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Adding...</span>
                </>
              ) : (
                <span>Add to Plan</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
