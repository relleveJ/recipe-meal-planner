"use client";

import { useEffect, useState, Suspense } from "react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ChefHat,
  Plus,
  Trash2,
  Edit2,
  ExternalLink,
  Loader2,
  Utensils,
  AlertTriangle,
  Image as ImageIcon,
  CalendarPlus,
} from "lucide-react";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";

type Ingredient = {
  name: string;
  measure: string;
};

type OwnRecipe = {
  id: string;
  recipe_id: string;
  title: string;
  ingredients: Ingredient[];
  steps: string;
  servings: number;
  photo_url: string | null;
  created_at: string;
};

function MyRecipesContent() {
  const [recipes, setRecipes] = useState<OwnRecipe[]>([]);
  const [loading, setLoading] = useState(true);

  // Create / Edit modal state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<OwnRecipe | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [title, setTitle] = useState("");
  const [servings, setServings] = useState(4);
  const [photoUrl, setPhotoUrl] = useState("");
  const [steps, setSteps] = useState("");
  const [ingredients, setIngredients] = useState<Ingredient[]>([
    { name: "", measure: "" },
  ]);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<OwnRecipe | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadRecipes() {
      try {
        const res = await fetch("/api/v1/my-recipes");
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setRecipes(data.recipes ?? []);
        } else {
          toast.error("Failed to load your recipes");
        }
      } catch {
        if (active) toast.error("Failed to load your recipes");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadRecipes();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  function openCreateModal() {
    setEditingRecipe(null);
    setTitle("");
    setServings(4);
    setPhotoUrl("");
    setSteps("");
    setIngredients([{ name: "", measure: "" }]);
    setDialogOpen(true);
  }

  function openEditModal(recipe: OwnRecipe) {
    setEditingRecipe(recipe);
    setTitle(recipe.title);
    setServings(recipe.servings || 4);
    setPhotoUrl(recipe.photo_url ?? "");
    setSteps(recipe.steps);
    setIngredients(
      recipe.ingredients.length > 0
        ? recipe.ingredients.map((ing) => ({ name: ing.name, measure: ing.measure || "" }))
        : [{ name: "", measure: "" }]
    );
    setDialogOpen(true);
  }

  function handleAddIngredientRow() {
    if (ingredients.length >= 40) {
      toast.error("Maximum 40 ingredients allowed");
      return;
    }
    setIngredients([...ingredients, { name: "", measure: "" }]);
  }

  function handleRemoveIngredientRow(index: number) {
    if (ingredients.length === 1) {
      toast.error("At least 1 ingredient is required");
      return;
    }
    setIngredients(ingredients.filter((_, i) => i !== index));
  }

  function handleIngredientChange(
    index: number,
    field: "name" | "measure",
    value: string
  ) {
    const updated = [...ingredients];
    updated[index][field] = value;
    setIngredients(updated);
  }

  async function handleSaveRecipe(e: React.FormEvent) {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Recipe title is required");
      return;
    }

    const filteredIngredients = ingredients
      .map((i) => ({ name: i.name.trim(), measure: i.measure.trim() }))
      .filter((i) => i.name.length > 0);

    if (filteredIngredients.length === 0) {
      toast.error("At least 1 ingredient with a name is required");
      return;
    }

    if (!steps.trim()) {
      toast.error("Preparation steps are required");
      return;
    }

    if (photoUrl.trim() && !/^https?:\/\//i.test(photoUrl.trim())) {
      toast.error("Photo URL must begin with http:// or https://");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        servings: Number(servings) || 4,
        steps: steps.trim(),
        photo_url: photoUrl.trim() ? photoUrl.trim() : null,
        ingredients: filteredIngredients,
      };

      const url = editingRecipe
        ? `/api/v1/my-recipes/${editingRecipe.id}`
        : "/api/v1/my-recipes";
      const method = editingRecipe ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to save recipe");
      }

      toast.success(
        editingRecipe ? "Recipe updated successfully" : "Recipe created successfully"
      );
      setDialogOpen(false);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save recipe";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRecipe() {
    if (!deleteTarget) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/my-recipes/${deleteTarget.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.message || "Failed to delete recipe");
      }

      toast.success("Recipe deleted");
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete recipe";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ChefHat className="size-8 text-primary" />
            <span>My Custom Recipes</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Create, manage, and schedule your own personal recipes in your meal plan.
          </p>
        </div>
        <Button onClick={openCreateModal} className="gap-1.5 self-start sm:self-auto">
          <Plus className="size-4" />
          <span>New Recipe</span>
        </Button>
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center p-8">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading recipes...</span>
          </div>
        </div>
      ) : recipes.length === 0 ? (
        <Card className="border-dashed p-12 text-center space-y-4">
          <Utensils className="size-12 mx-auto text-muted-foreground/60" />
          <div>
            <h3 className="text-lg font-semibold">No custom recipes yet</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
              Share your favorite home recipes! Once created, you can add them to your weekly meal
              plans, calculate their nutrition, and generate grocery lists.
            </p>
          </div>
          <Button onClick={openCreateModal} className="gap-1.5">
            <Plus className="size-4" />
            <span>Create First Recipe</span>
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((recipe) => (
            <Card key={recipe.id} className="group overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/30">
              <div>
                <div className="relative aspect-video w-full bg-muted overflow-hidden">
                  {recipe.photo_url ? (
                    <Image
                      src={recipe.photo_url}
                      alt={recipe.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      unoptimized
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <ImageIcon className="size-8 opacity-40" />
                    </div>
                  )}
                  <Badge variant="secondary" className="absolute top-2 left-2 text-xs">
                    Custom Recipe
                  </Badge>
                  <Badge variant="outline" className="absolute top-2 right-2 bg-background/80 text-xs">
                    {recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}
                  </Badge>
                </div>

                <CardHeader className="p-4 pb-2">
                  <CardTitle className="text-base line-clamp-1">{recipe.title}</CardTitle>
                  <CardDescription className="text-xs">
                    {recipe.ingredients.length} {recipe.ingredients.length === 1 ? "ingredient" : "ingredients"}
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-4 pt-0">
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {recipe.steps}
                  </p>
                </CardContent>
              </div>

              <CardFooter className="p-4 pt-0 border-t mt-4 flex items-center justify-between gap-1.5">
                <Link href={`/recipes/${recipe.recipe_id}`} className="flex-1 min-w-0">
                  <Button variant="outline" size="sm" className="w-full gap-1 text-xs">
                    <ExternalLink className="size-3" />
                    <span className="truncate">View</span>
                  </Button>
                </Link>
                <AddToPlanDialog
                  recipeId={recipe.recipe_id}
                  recipeTitle={recipe.title}
                  trigger={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      title="Add to meal plan"
                      aria-label={`Add ${recipe.title} to meal plan`}
                    >
                      <CalendarPlus className="size-3.5 text-primary" />
                    </Button>
                  }
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openEditModal(recipe)}
                  className="gap-1 text-xs"
                >
                  <Edit2 className="size-3" />
                  <span>Edit</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleteTarget(recipe)}
                  className="text-destructive hover:text-destructive gap-1 text-xs"
                >
                  <Trash2 className="size-3" />
                  <span>Delete</span>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Recipe Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ChefHat className="size-5 text-primary" />
              <span>{editingRecipe ? "Edit Recipe" : "Create New Recipe"}</span>
            </DialogTitle>
            <DialogDescription>
              Add your recipe details, ingredients, and preparation steps.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRecipe} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="recipe-title">
                Recipe Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="recipe-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Grandma's Chicken Adobo"
                required
                maxLength={120}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="recipe-servings">Servings (1-50)</Label>
                <Input
                  id="recipe-servings"
                  type="number"
                  min={1}
                  max={50}
                  value={servings}
                  onChange={(e) => setServings(parseInt(e.target.value, 10) || 1)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="recipe-photo">Photo URL (Optional)</Label>
                <Input
                  id="recipe-photo"
                  type="url"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  maxLength={500}
                />
              </div>
            </div>

            {/* Dynamic Ingredients */}
            <div className="space-y-2 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div>
                  <Label>
                    Ingredients <span className="text-destructive">*</span>
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    e.g. &quot;Chicken breast&quot; and &quot;500 g&quot;
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddIngredientRow}
                  className="gap-1 text-xs"
                >
                  <Plus className="size-3" />
                  <span>Add Ingredient</span>
                </Button>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {ingredients.map((ing, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      placeholder={`Ingredient ${idx + 1}`}
                      value={ing.name}
                      onChange={(e) => handleIngredientChange(idx, "name", e.target.value)}
                      maxLength={80}
                      className="flex-2"
                      required={idx === 0}
                    />
                    <Input
                      placeholder="Measure (e.g. 200g, 1 cup)"
                      value={ing.measure}
                      onChange={(e) => handleIngredientChange(idx, "measure", e.target.value)}
                      maxLength={40}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveIngredientRow(idx)}
                      disabled={ingredients.length <= 1}
                      className="text-muted-foreground hover:text-destructive shrink-0"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {/* Steps */}
            <div className="space-y-1.5 pt-2 border-t">
              <Label htmlFor="recipe-steps">
                Instructions / Steps <span className="text-destructive">*</span>
              </Label>
              <textarea
                id="recipe-steps"
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                placeholder="1. Marinate the chicken in soy sauce and vinegar...&#10;2. Brown garlic in a pan...&#10;3. Simmer until tender."
                rows={5}
                required
                maxLength={5000}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving && <Loader2 className="size-4 animate-spin" />}
                <span>{editingRecipe ? "Update Recipe" : "Save Recipe"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Delete Custom Recipe</span>
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{deleteTarget?.title}&quot;? This will also remove it
              from your saved meal plans and favorites.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteRecipe}
              disabled={deleting}
              className="gap-2"
            >
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>Delete Recipe</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

export default function MyRecipesPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading custom recipes...</span>
          </div>
        </main>
      }
    >
      <MyRecipesContent />
    </Suspense>
  );
}
