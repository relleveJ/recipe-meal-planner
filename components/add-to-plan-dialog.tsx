"use client";

import { useState } from "react";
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

type AddToPlanDialogProps = {
  recipeId?: string;
  recipeTitle?: string;
  defaultDate?: string;
  defaultSlot?: "breakfast" | "lunch" | "dinner" | "snack";
  onSuccess?: () => void;
  trigger?: React.ReactNode;
};

const SLOTS = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
] as const;

export function AddToPlanDialog({
  recipeId: fixedRecipeId,
  recipeTitle: fixedRecipeTitle,
  defaultDate,
  defaultSlot = "dinner",
  onSuccess,
  trigger,
}: AddToPlanDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Search state (only when recipe is not pre-selected)
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ id: string; title: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [ownRecipes, setOwnRecipes] = useState<{ id: string; title: string }[]>([]);
  const [loadingOwn, setLoadingOwn] = useState(false);
  const [ownLoaded, setOwnLoaded] = useState(false);
  const [favoriteRecipes, setFavoriteRecipes] = useState<{ id: string; title: string }[]>([]);
  const [loadingFavs, setLoadingFavs] = useState(false);
  const [favsLoaded, setFavsLoaded] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<{ id: string; title: string } | null>(
    fixedRecipeId && fixedRecipeTitle ? { id: fixedRecipeId, title: fixedRecipeTitle } : null
  );

  async function loadFavoriteRecipes() {
    if (favsLoaded) return;
    setLoadingFavs(true);
    try {
      const res = await fetch("/api/v1/favorites");
      if (res.ok) {
        const data = await res.json();
        setFavoriteRecipes(
          (data.favorites ?? []).map((f: { recipe_id: string; title: string }) => ({
            id: f.recipe_id,
            title: f.title,
          }))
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
          (data.recipes ?? []).map((r: { recipe_id: string; title: string }) => ({
            id: r.recipe_id,
            title: r.title,
          }))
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
  const [date, setDate] = useState(
    defaultDate ?? new Date().toISOString().split("T")[0]
  );
  const [slot, setSlot] = useState<"breakfast" | "lunch" | "dinner" | "snack">(defaultSlot);
  const [servings, setServings] = useState("1");
  const [submitting, setSubmitting] = useState(false);

  function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen);
    if (isOpen) {
      if (fixedRecipeId && fixedRecipeTitle) {
        setSelectedRecipe({ id: fixedRecipeId, title: fixedRecipeTitle });
      } else {
        setSelectedRecipe(null);
      }
      if (defaultDate) {
        setDate(defaultDate);
      }
      if (defaultSlot) {
        setSlot(defaultSlot);
      }
      setServings("1");
      setSearchQuery("");
      setSearchResults([]);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/v1/recipes?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Search failed");
      setSearchResults(data.recipes ?? []);
    } catch {
      toast.error("Could not find recipes");
    } finally {
      setSearching(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const recipe = selectedRecipe ?? (fixedRecipeId && fixedRecipeTitle ? { id: fixedRecipeId, title: fixedRecipeTitle } : null);
    if (!recipe) {
      toast.error("Please select a recipe");
      return;
    }

    const numServings = parseFloat(servings);
    if (isNaN(numServings) || numServings <= 0 || numServings > 20) {
      toast.error("Servings must be between 0.1 and 20");
      return;
    }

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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlus className="size-5 text-primary" />
            <span>Add Meal to Planner</span>
          </DialogTitle>
          <DialogDescription>
            Assign a recipe to your weekly plan with day, meal slot, and servings.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Recipe Selection */}
          {!fixedRecipeId && (
            <div className="space-y-2">
              <Label>Select Recipe</Label>

              {selectedRecipe ? (
                <div className="flex items-center justify-between rounded-lg border bg-muted/50 p-2.5 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <Utensils className="size-4 text-primary shrink-0" />
                    <span className="font-medium truncate">{selectedRecipe.title}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedRecipe(null)}
                    className="text-xs text-muted-foreground"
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
                      <div className="max-h-36 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {favoriteRecipes.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between"
                          >
                            <span className="truncate">{r.title}</span>
                            <span className="text-primary font-medium ml-2 shrink-0">Select</span>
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
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleSearch}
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
                      <div className="max-h-36 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {searchResults.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between"
                          >
                            <span className="truncate">{r.title}</span>
                            <span className="text-muted-foreground ml-2 shrink-0">Select</span>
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
                      <div className="max-h-36 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {ownRecipes.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between"
                          >
                            <span className="truncate">{r.title}</span>
                            <span className="text-muted-foreground ml-2 shrink-0">Select</span>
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
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Selected recipe:</p>
              <p className="font-semibold text-foreground mt-0.5">{fixedRecipeTitle}</p>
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

          {/* Servings Input */}
          <div className="space-y-1.5">
            <Label htmlFor="plan-servings">Servings (1 – 20)</Label>
            <Input
              id="plan-servings"
              type="number"
              step="0.5"
              min="0.1"
              max="20"
              required
              value={servings}
              onChange={(e) => setServings(e.target.value)}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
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
              disabled={submitting || (!selectedRecipe && !fixedRecipeId)}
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
