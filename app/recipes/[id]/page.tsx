"use client";

import { use, useEffect, useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Utensils,
  ExternalLink,
  Flame,
  Wheat,
  Dna,
  Droplet,
  GlassWater,
  AlertCircle,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Info,
  Edit2,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";
import { DrinkDetailDialog, useDrinkDetail } from "@/components/drink-detail-dialog";
import { ServingSelector } from "@/components/serving-selector";
import { mondayOf } from "@/lib/dates";
import { findAllergens } from "@/lib/diet";
import {
  DEFAULT_BASE_SERVINGS,
  clampServings,
  scaleRecipeIngredients,
  validateServingsInput,
} from "@/lib/serving-scale";
import type { Recipe } from "@/lib/services/themealdb";
import type { RecipeNutrition } from "@/lib/nutrition";
import type { DrinkSummary } from "@/lib/services/thecocktaildb";

type PageProps = {
  params: Promise<{ id: string }>;
};

function RecipeDetailContent({ params }: PageProps) {
  const { id } = use(params);

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [nutrition, setNutrition] = useState<RecipeNutrition | null>(null);
  const [drinks, setDrinks] = useState<DrinkSummary[]>([]);
  const [userAllergens, setUserAllergens] = useState<string[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isCompletedInPlan, setIsCompletedInPlan] = useState(false);
  const [servingsInput, setServingsInput] = useState<string>("4");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const {
    viewingDrink,
    loading: drinkDetailLoading,
    openDrink,
    closeDrink,
  } = useDrinkDetail();

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const todayStr = new Date().toISOString().split("T")[0];
        const monday = mondayOf(todayStr);

        // Fetch recipe, nutrition, user profile allergens, favorite status, and grocery completion
        const [recipeRes, profileRes, favRes, groceryRes] = await Promise.all([
          fetch(`/api/v1/recipes/${encodeURIComponent(id)}`),
          fetch("/api/v1/profile").catch(() => null),
          fetch("/api/v1/favorites").catch(() => null),
          fetch(`/api/v1/grocery-list?week=${monday}`).catch(() => null),
        ]);

        if (!recipeRes.ok) {
          const err = await recipeRes.json();
          throw new Error(err.error?.message || "Failed to load recipe");
        }
        const data = await recipeRes.json();
        setRecipe(data.recipe);
        setNutrition(data.nutrition);
        const initialBase =
          Number(data.nutrition?.servings) ||
          Number(data.recipe?.servings) ||
          DEFAULT_BASE_SERVINGS;
        setServingsInput(String(clampServings(initialBase)));

        if (profileRes && profileRes.ok) {
          const profData = await profileRes.json();
          if (Array.isArray(profData.profile?.allergens)) {
            setUserAllergens(profData.profile.allergens);
          }
        }

        if (favRes && favRes.ok) {
          const favData = await favRes.json();
          const match = (favData.favorites ?? []).some(
            (f: { recipe_id: string }) => f.recipe_id === id
          );
          setIsFavorite(match);
        }

        if (groceryRes && groceryRes.ok) {
          const gData = await groceryRes.json();
          setIsCompletedInPlan((gData.completedRecipeIds ?? []).includes(id));
        }

        // Fetch drink suggestions (FR-14)
        try {
          const drinkRes = await fetch(`/api/v1/suggestions/drinks?recipeId=${encodeURIComponent(id)}`);
          if (drinkRes.ok) {
            const drinkData = await drinkRes.json();
            setDrinks(drinkData.drinks ?? []);
          }
        } catch {
          // If drink call fails, hide the drink card without failing the page
          setDrinks([]);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Recipe not found";
        setError(msg);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [id]);

  if (loading) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <span className="text-base">Loading recipe details...</span>
        </div>
      </main>
    );
  }

  if (error || !recipe) {
    return (
      <main className="mx-auto max-w-2xl p-6 py-12 text-center">
        <div className="flex flex-col items-center gap-4">
          <AlertCircle className="size-10 text-destructive" />
          <h1 className="text-2xl font-bold">Recipe Not Found</h1>
          <p className="text-muted-foreground">{error || "Could not find the requested recipe."}</p>
          <Link href="/recipes">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="size-4" />
              <span>Back to search</span>
            </Button>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 py-8 sm:p-6">
      {/* Back button */}
      <div>
        <Link href="/recipes" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          <span>Back to recipes</span>
        </Link>
      </div>

      {/* Header section */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-start">
        {recipe.image && (
          <div className="relative aspect-video sm:aspect-4/3 w-full overflow-hidden rounded-xl border bg-muted shadow-sm">
            <Image
              src={recipe.image}
              alt={recipe.title}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
              unoptimized
            />
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2 items-center">
                {isCompletedInPlan && (
                  <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1 shadow-2xs">
                    <CheckCircle2 className="size-3.5" />
                    <span>In Weekly Plan • Ready to Cook</span>
                  </Badge>
                )}
                {recipe.category && <Badge variant="secondary">{recipe.category}</Badge>}
                {recipe.area && <Badge variant="outline">{recipe.area} Cuisine</Badge>}
              </div>
              <div className="flex items-center gap-2">
                <AddToPlanDialog
                  recipeId={recipe.id}
                  recipeTitle={recipe.title}
                  recipeImage={recipe.image}
                  defaultServings={
                    validateServingsInput(servingsInput).value ??
                    clampServings(nutrition?.servings ?? DEFAULT_BASE_SERVINGS)
                  }
                  baseServings={nutrition?.servings ?? DEFAULT_BASE_SERVINGS}
                  ingredients={recipe.ingredients}
                />
                <FavoriteButton
                  recipeId={recipe.id}
                  title={recipe.title}
                  image={recipe.image}
                  initialFavorite={isFavorite}
                  onToggle={setIsFavorite}
                  showText
                  variant="outline"
                  size="sm"
                />
              </div>
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{recipe.title}</h1>

            {/* Allergen Warning Alert (FR-11) */}
            {userAllergens.length > 0 && (
              (() => {
                const matches = findAllergens(recipe, userAllergens);
                if (matches.length === 0) return null;
                return (
                  <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300 flex items-start gap-2.5 text-xs">
                    <ShieldAlert className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div>
                      <span className="font-semibold">Allergen Warning: </span>
                      <span>
                        Contains: {matches.map((m) => `${m.allergen} (${m.ingredient})`).join(", ")}
                      </span>
                    </div>
                  </div>
                );
              })()
            )}
          </div>

          {/* Source Link & Credit or Own Recipe Actions (FR-08, FR-10) */}
          {recipe.id.startsWith("own-") ? (
            <div className="flex items-center gap-2 pt-2">
              <Badge variant="secondary">My Custom Recipe</Badge>
              <Link href="/my-recipes">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <Edit2 className="size-3.5" />
                  <span>Edit in My Recipes</span>
                </Button>
              </Link>
            </div>
          ) : (
            recipe.source && (
              <div className="flex flex-col gap-1 text-xs text-muted-foreground pt-2">
                <p>
                  Recipe data from{" "}
                  <a
                    href={recipe.source}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline underline-offset-4 text-foreground inline-flex items-center gap-1"
                  >
                    TheMealDB <ExternalLink className="size-3" />
                  </a>
                </p>
              </div>
            )
          )}
        </div>
      </div>

      {/* Nutrition Card (FR-06) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flame className="size-5 text-orange-500" />
            <span>Nutrition per Serving</span>
          </CardTitle>
          <CardDescription>
            Estimated for {nutrition?.servings ?? 4} servings from USDA FoodData Central.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {nutrition ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border bg-card p-3 text-center">
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Flame className="size-3.5 text-orange-500" />
                    <span>Calories</span>
                  </div>
                  <p className="mt-1 text-xl font-bold">{nutrition.perServing.calories}</p>
                  <p className="text-[10px] text-muted-foreground">kcal</p>
                </div>
                <div className="rounded-lg border bg-card p-3 text-center">
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Dna className="size-3.5 text-blue-500" />
                    <span>Protein</span>
                  </div>
                  <p className="mt-1 text-xl font-bold">{nutrition.perServing.protein}g</p>
                  <p className="text-[10px] text-muted-foreground">per serving</p>
                </div>
                <div className="rounded-lg border bg-card p-3 text-center">
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Wheat className="size-3.5 text-amber-500" />
                    <span>Carbs</span>
                  </div>
                  <p className="mt-1 text-xl font-bold">{nutrition.perServing.carbs}g</p>
                  <p className="text-[10px] text-muted-foreground">per serving</p>
                </div>
                <div className="rounded-lg border bg-card p-3 text-center">
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Droplet className="size-3.5 text-red-500" />
                    <span>Fat</span>
                  </div>
                  <p className="mt-1 text-xl font-bold">{nutrition.perServing.fat}g</p>
                  <p className="text-[10px] text-muted-foreground">per serving</p>
                </div>
              </div>

              {/* Excluded Ingredients Warning (FR-06) */}
              {nutrition.missing && nutrition.missing.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-semibold text-amber-800 dark:text-amber-300">
                      Partial Nutrition Estimate ({nutrition.missing.length} ingredient{nutrition.missing.length === 1 ? "" : "s"} uncalculated)
                    </span>
                    <p className="leading-relaxed">
                      The following ingredients could not be converted or matched in USDA FoodData Central:{" "}
                      <strong className="text-foreground">{nutrition.missing.join(", ")}</strong>.
                      Total calories and macros shown above are partial estimates and may be lower than actual values.
                    </p>
                  </div>
                </div>
              )}


              {/* Mandatory Medical Disclaimer (FR-06) */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Info className="size-3.5 shrink-0" />
                <span>Estimates only, not medical advice.</span>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
              <Info className="size-4 shrink-0 mt-0.5" />
              <span>Nutrition data is temporarily unavailable for this recipe.</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ingredients & Instructions Grid */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        {/* Ingredients Column */}
        <div className="space-y-4 md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Utensils className="size-4 text-primary" />
                <span>Ingredients</span>
              </CardTitle>
              <CardDescription>
                Adjust servings below to recalculate ingredient quantities.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(() => {
                const baseYield = nutrition?.servings ?? DEFAULT_BASE_SERVINGS;
                const parsedServings = validateServingsInput(servingsInput);
                const activeServings = parsedServings.valid && parsedServings.value !== null
                  ? parsedServings.value
                  : baseYield;
                const scaled = scaleRecipeIngredients(
                  recipe.ingredients,
                  baseYield,
                  activeServings,
                );
                return (
                  <>
                    <ServingSelector
                      id="recipe-detail-servings"
                      label="Scale Servings"
                      description={`Recipe base yield: ${baseYield} servings`}
                      value={servingsInput}
                      onChange={setServingsInput}
                    />
                    <ul className="divide-y text-sm border-t pt-2">
                      {scaled.map((ing, i) => (
                        <li key={i} className="flex justify-between gap-2 py-2.5">
                          <span className="font-medium text-foreground">{ing.name}</span>
                          <span className="text-muted-foreground ml-2 text-right font-mono text-xs self-center">
                            {ing.scaledMeasure}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </div>

        {/* Instructions Column */}
        <div className="space-y-4 md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Instructions</CardTitle>
            </CardHeader>
            <CardContent>
              {recipe.instructions ? (
                <div className="prose dark:prose-invert max-w-none text-sm leading-relaxed whitespace-pre-line text-foreground/90">
                  {recipe.instructions}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No instructions provided.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Suggested Non-Alcoholic Drinks Card (FR-14) */}
      {drinks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GlassWater className="size-5 text-blue-500" />
              <span>Suggested Drink Pairing</span>
            </CardTitle>
            <CardDescription>
              Click any non-alcoholic drink to view preparation instructions and add it to your meal plan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {drinks.map((drink) => (
                <button
                  key={drink.id}
                  type="button"
                  onClick={() => openDrink(drink)}
                  className="group flex items-center gap-3 rounded-lg border bg-card p-3 text-left shadow-xs cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/40 hover:bg-muted/30"
                >
                  {drink.image && (
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-md bg-muted">
                      <Image
                        src={drink.image}
                        alt={drink.name}
                        fill
                        sizes="56px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                        unoptimized
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold transition-colors group-hover:text-primary">
                      {drink.name}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>Non-Alcoholic</span>
                      <span className="inline-flex items-center gap-1 font-medium text-primary">
                        <span>View Prep</span>
                        <ArrowRight className="size-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <DrinkDetailDialog
        drink={viewingDrink}
        loading={drinkDetailLoading}
        onClose={closeDrink}
      />
    </main>
  );
}

export default function RecipeDetailPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span className="text-base">Loading recipe details...</span>
          </div>
        </main>
      }
    >
      <RecipeDetailContent params={params} />
    </Suspense>
  );
}
