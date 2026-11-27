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
import { Checkbox } from "@/components/ui/checkbox";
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
import { PaginationControls } from "@/components/pagination-controls";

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

const PAGE_SIZE = 9;

function MyRecipesContent() {
  const [recipes, setRecipes] = useState<OwnRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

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

      toast.success(`Deleted "${deleteTarget.title}"`);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTarget.id);
        return next;
      });
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete recipe";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  async function handleBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setDeleting(true);
    try {
      const results = await Promise.all(
        ids.map((id) => fetch(`/api/v1/my-recipes/${id}`, { method: "DELETE" }))
      );
      const deletedCount = results.filter((r) => r.ok).length;
      if (deletedCount === 0) throw new Error("Failed to delete selected recipes");

      toast.success(`Deleted ${deletedCount} custom recipe${deletedCount === 1 ? "" : "s"}`);
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      setCurrentPage(1);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete selected recipes";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(recipes.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecipes = recipes.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const allSelected =
    recipes.length > 0 && recipes.every((r) => selectedIds.has(r.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(recipes.map((r) => r.id)));
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 py-8 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <ChefHat className="size-8 text-primary" />
            <span>My Custom Recipes</span>
            {recipes.length > 0 && (
              <Badge variant="secondary" className="text-xs font-medium">
                {recipes.length}
              </Badge>
            )}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create, manage, and schedule your own personal recipes in your meal plan.
          </p>
        </div>
        <Button onClick={openCreateModal} className="gap-1.5 self-start sm:self-auto">
          <Plus className="size-4" />
          <span>New Recipe</span>
        </Button>
      </div>

      {/* Select All & Bulk Delete Bar */}
      {!loading && recipes.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-2.5 text-xs">
          <label className="flex items-center gap-2.5 cursor-pointer select-none font-medium">
            <Checkbox
              checked={allSelected}
              onCheckedChange={toggleSelectAll}
              aria-label="Select all custom recipes"
            />
            <span>
              Select All ({selectedIds.size} of {recipes.length} selected)
            </span>
          </label>
          {selectedIds.size > 0 && (
            <Button
              type="button"
              variant="destructive"
              size="xs"
              onClick={() => setBulkDeleteOpen(true)}
              className="gap-1.5"
            >
              <Trash2 className="size-3.5" />
              <span>Delete Selected ({selectedIds.size})</span>
            </Button>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center p-8">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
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
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedRecipes.map((recipe) => {
              const isSelected = selectedIds.has(recipe.id);

              return (
                <Card
                  key={recipe.id}
                  className={`group overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    isSelected
                      ? "border-primary ring-2 ring-primary/20"
                      : "hover:border-primary/30"
                  }`}
                >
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
                      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-2">
                        <div className="rounded bg-background/90 p-1 backdrop-blur-xs shadow-xs border">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleOne(recipe.id)}
                            aria-label={`Select ${recipe.title}`}
                          />
                        </div>
                        <Badge variant="secondary" className="text-[11px] bg-background/90 backdrop-blur-xs">
                          Custom
                        </Badge>
                      </div>
                      <Badge
                        variant="outline"
                        className="absolute top-2.5 right-2.5 bg-background/90 backdrop-blur-xs text-[11px]"
                      >
                        {recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}
                      </Badge>
                    </div>

                    <CardHeader className="p-4 pb-2">
                      <CardTitle className="text-base font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                        {recipe.title}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {recipe.ingredients.length}{" "}
                        {recipe.ingredients.length === 1 ? "ingredient" : "ingredients"}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="px-4 pb-4 pt-0">
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {recipe.steps}
                      </p>
                    </CardContent>
                  </div>

                  <CardFooter className="p-3.5 border-t bg-muted/30 flex items-center gap-1.5">
                    <Link href={`/recipes/${recipe.recipe_id}`} className="flex-1 min-w-0">
                      <Button variant="outline" size="sm" className="w-full justify-center gap-1.5 text-xs">
                        <ExternalLink className="size-3.5 shrink-0" />
                        <span className="truncate">View</span>
                      </Button>
                    </Link>
                    <AddToPlanDialog
                      recipeId={recipe.recipe_id}
                      recipeTitle={recipe.title}
                      recipeImage={recipe.photo_url}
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
                      variant="outline"
                      size="icon-sm"
                      onClick={() => openEditModal(recipe)}
                      title="Edit recipe"
                      aria-label={`Edit ${recipe.title}`}
                    >
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleteTarget(recipe)}
                      title="Delete recipe"
                      aria-label={`Delete ${recipe.title}`}
                      className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          <PaginationControls
            currentPage={safePage}
            totalItems={recipes.length}
            pageSize={PAGE_SIZE}
            itemLabel="recipes"
            onPageChange={setCurrentPage}
            scrollToTop={120}
          />
        </>
      )}

      {/* Create / Edit Recipe Dialog (Aligned Form Layout) */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ChefHat className="size-5 text-primary" />
              <span>{editingRecipe ? "Edit Custom Recipe" : "Create New Recipe"}</span>
            </DialogTitle>
            <DialogDescription>
              Add your recipe details, ingredients, and preparation steps. Nutrition is calculated automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRecipe} className="space-y-5 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="space-y-1.5 sm:col-span-8">
                <Label htmlFor="recipe-title" className="text-xs font-semibold">
                  Recipe Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="recipe-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Grandma's Chicken Adobo"
                  required
                  maxLength={120}
                  className="h-9"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-4">
                <Label htmlFor="recipe-servings" className="text-xs font-semibold">
                  Servings (1–50) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="recipe-servings"
                  type="number"
                  min={1}
                  max={50}
                  value={servings}
                  onChange={(e) => setServings(parseInt(e.target.value, 10) || 1)}
                  required
                  className="h-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="recipe-photo" className="text-xs font-semibold">
                Photo URL (Optional)
              </Label>
              <div className="flex items-center gap-3">
                <Input
                  id="recipe-photo"
                  type="url"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  maxLength={500}
                  className="h-9 flex-1"
                />
                {photoUrl.trim() && /^https?:\/\//i.test(photoUrl.trim()) && (
                  <div className="relative size-9 shrink-0 overflow-hidden rounded-md border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoUrl.trim()}
                      alt="Recipe preview"
                      className="size-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Aligned Dynamic Ingredients */}
            <div className="space-y-2.5 pt-3 border-t">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Label className="text-xs font-semibold">
                    Ingredients <span className="text-destructive">*</span>
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    List each ingredient and its measure (e.g. &quot;Chicken breast&quot; / &quot;500 g&quot;).
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddIngredientRow}
                  className="gap-1 text-xs shrink-0"
                >
                  <Plus className="size-3.5" />
                  <span>Add Row</span>
                </Button>
              </div>

              <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-medium text-muted-foreground">
                <span className="col-span-6">Ingredient Name</span>
                <span className="col-span-5">Measure / Quantity</span>
                <span className="col-span-1 text-right" />
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {ingredients.map((ing, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      placeholder={`Ingredient ${idx + 1}`}
                      value={ing.name}
                      onChange={(e) => handleIngredientChange(idx, "name", e.target.value)}
                      maxLength={80}
                      className="col-span-6 h-8 text-xs"
                      required={idx === 0}
                    />
                    <Input
                      placeholder="e.g. 200g, 1 cup"
                      value={ing.measure}
                      onChange={(e) => handleIngredientChange(idx, "measure", e.target.value)}
                      maxLength={40}
                      className="col-span-5 h-8 text-xs"
                    />
                    <div className="col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleRemoveIngredientRow(idx)}
                        disabled={ingredients.length <= 1}
                        aria-label={`Remove ingredient ${idx + 1}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Steps */}
            <div className="space-y-1.5 pt-3 border-t">
              <Label htmlFor="recipe-steps" className="text-xs font-semibold">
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
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <DialogFooter className="border-t pt-4 gap-2 sm:gap-2">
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

      {/* Single Delete Warning Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Delete Custom Recipe</span>
            </DialogTitle>
            <DialogDescription>
              Warning: Deleting &quot;{deleteTarget?.title}&quot; is permanent and will also remove it
              from your saved meal plans and favorites.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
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

      {/* Bulk Delete Warning Dialog */}
      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Delete {selectedIds.size} Selected Recipes?</span>
            </DialogTitle>
            <DialogDescription>
              Warning: This action cannot be undone. All {selectedIds.size} selected custom recipes will be permanently deleted and removed from your meal plans and favorites.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setBulkDeleteOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkDelete}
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
                  <span>Confirm Delete ({selectedIds.size})</span>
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
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Loading custom recipes...</span>
          </div>
        </main>
      }
    >
      <MyRecipesContent />
    </Suspense>
  );
}
