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
import { Button } from "@/components/ui/button";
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
import {
  Heart,
  Trash2,
  Loader2,
  ArrowRight,
  UtensilsCrossed,
  CalendarPlus,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { mondayOf } from "@/lib/dates";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";
import { PaginationControls } from "@/components/pagination-controls";

type FavoriteItem = {
  id: string;
  recipe_id: string;
  title: string;
  image: string | null;
  created_at: string;
};

const PAGE_SIZE = 12;

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [completedRecipeIds, setCompletedRecipeIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Selection & Warning Dialogs
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<FavoriteItem | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function fetchFavoritesAndPlan() {
      try {
        const todayStr = new Date().toISOString().split("T")[0];
        const monday = mondayOf(todayStr);

        const [favRes, groceryRes] = await Promise.all([
          fetch("/api/v1/favorites"),
          fetch(`/api/v1/grocery-list?week=${monday}`).catch(() => null),
        ]);

        if (!favRes.ok) throw new Error("Failed to load favorites");
        const favData = await favRes.json();
        setFavorites(favData.favorites ?? []);

        if (groceryRes && groceryRes.ok) {
          const gData = await groceryRes.json();
          setCompletedRecipeIds(gData.completedRecipeIds ?? []);
        }
      } catch {
        toast.error("Could not load favorites");
      } finally {
        setLoading(false);
      }
    }

    fetchFavoritesAndPlan();
  }, []);

  async function confirmSingleRemove() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/favorites/${encodeURIComponent(deleteTarget.recipe_id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove favorite");
      setFavorites((prev) => {
        const next = prev.filter((f) => f.recipe_id !== deleteTarget.recipe_id);
        const maxPage = Math.max(1, Math.ceil(next.length / PAGE_SIZE));
        setCurrentPage((p) => Math.min(p, maxPage));
        return next;
      });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTarget.recipe_id);
        return next;
      });
      toast.success(`Removed "${deleteTarget.title}" from favorites`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove favorite";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmBulkRemove() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setDeleting(true);
    try {
      const results = await Promise.all(
        ids.map((recipeId) =>
          fetch(`/api/v1/favorites/${encodeURIComponent(recipeId)}`, { method: "DELETE" })
        )
      );
      const removedSet = new Set(ids.filter((_, idx) => results[idx].ok));
      if (removedSet.size === 0) throw new Error("Failed to remove selected favorites");

      setFavorites((prev) => {
        const next = prev.filter((f) => !removedSet.has(f.recipe_id));
        const maxPage = Math.max(1, Math.ceil(next.length / PAGE_SIZE));
        setCurrentPage((p) => Math.min(p, maxPage));
        return next;
      });
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      toast.success(`Removed ${removedSet.size} favorite recipe${removedSet.size === 1 ? "" : "s"}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove selected favorites";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-primary" />
          <span>Loading your favorites...</span>
        </div>
      </main>
    );
  }

  const totalPages = Math.max(1, Math.ceil(favorites.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedFavorites = favorites.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const allSelected =
    favorites.length > 0 && favorites.every((f) => selectedIds.has(f.recipe_id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(favorites.map((f) => f.recipe_id)));
    }
  }

  function toggleOne(recipeId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(recipeId)) next.delete(recipeId);
      else next.add(recipeId);
      return next;
    });
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 py-8 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Heart className="size-7 fill-destructive text-destructive" />
            <span>Favorite Recipes</span>
            {favorites.length > 0 && (
              <Badge variant="secondary" className="text-xs font-medium ml-1">
                {favorites.length} saved
              </Badge>
            )}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Recipes you have saved for easy planning and quick access.
          </p>
        </div>
        {favorites.length > 0 && (
          <Link href="/recipes">
            <Button
              variant="outline"
              size="sm"
              className="group gap-1.5 self-start hover:border-primary/40 hover:bg-primary/5"
            >
              <span>Find more recipes</span>
              <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Button>
          </Link>
        )}
      </div>

      {/* Select All & Bulk Delete Bar */}
      {favorites.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-2.5 text-xs">
          <label className="flex items-center gap-2.5 cursor-pointer select-none font-medium">
            <Checkbox
              checked={allSelected}
              onCheckedChange={toggleSelectAll}
              aria-label="Select all favorite recipes"
            />
            <span>
              Select All ({selectedIds.size} of {favorites.length} selected)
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
              <span>Remove Selected ({selectedIds.size})</span>
            </Button>
          )}
        </div>
      )}

      {favorites.length === 0 ? (
        <Card className="border-dashed p-12 text-center animate-fade-in-up">
          <CardContent className="space-y-4 pt-6">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted">
              <Heart className="size-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">No favorite recipes yet</h2>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                Explore recipes and click the heart icon on any meal to save it to your collection.
              </p>
            </div>
            <Link href="/recipes" className="inline-block pt-2">
              <Button className="group gap-2">
                <span>Browse Recipes</span>
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {paginatedFavorites.map((item) => {
              const isCompletedInPlan = completedRecipeIds.includes(item.recipe_id);
              const isSelected = selectedIds.has(item.recipe_id);

              return (
                <Card
                  key={item.id}
                  className={`group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    isSelected
                      ? "border-primary ring-2 ring-primary/20"
                      : isCompletedInPlan
                      ? "border-emerald-500/40 ring-1 ring-emerald-500/20"
                      : "hover:border-primary/30"
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-muted">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        unoptimized
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center bg-muted text-muted-foreground">
                        <UtensilsCrossed className="size-8" />
                      </div>
                    )}

                    <div className="absolute top-2.5 left-2.5 z-10 rounded bg-background/90 p-1 backdrop-blur-xs shadow-xs border">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleOne(item.recipe_id)}
                        aria-label={`Select ${item.title}`}
                      />
                    </div>

                    {isCompletedInPlan && (
                      <div className="absolute top-2.5 right-2.5 z-10">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-background/95 backdrop-blur-xs px-2 py-0.5 rounded-full border border-emerald-500/40 shadow-xs">
                          <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Ready to cook</span>
                        </span>
                      </div>
                    )}
                  </div>
                  <CardHeader className="flex-1 p-4 pb-2">
                    <CardTitle className="line-clamp-2 text-base font-semibold transition-colors group-hover:text-primary">
                      {item.title}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Saved on {new Date(item.created_at).toLocaleDateString()}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className="flex items-center gap-1.5 p-4 pt-2">
                    <Link href={`/recipes/${item.recipe_id}`} className="flex-1 min-w-0">
                      <Button
                        variant="outline"
                        size="sm"
                        className="group/btn w-full justify-between gap-1 text-xs hover:border-primary/40 hover:bg-primary/5"
                      >
                        <span className="truncate">View</span>
                        <ArrowRight className="size-3 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                      </Button>
                    </Link>
                    <AddToPlanDialog
                      recipeId={item.recipe_id}
                      recipeTitle={item.title}
                      recipeImage={item.image}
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
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleteTarget(item)}
                      className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                      aria-label={`Remove ${item.title} from favorites`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          <PaginationControls
            currentPage={safePage}
            totalItems={favorites.length}
            pageSize={PAGE_SIZE}
            itemLabel="favorites"
            onPageChange={setCurrentPage}
            scrollToTop={120}
          />
        </>
      )}

      {/* Single Remove Warning Dialog */}
      <Dialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Remove from Favorites?</span>
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to remove &quot;{deleteTarget?.title}&quot; from your saved favorites?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmSingleRemove}
              disabled={deleting}
              className="gap-2"
            >
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Removing...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>Remove</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Remove Warning Dialog */}
      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Remove {selectedIds.size} Selected Favorites?</span>
            </DialogTitle>
            <DialogDescription>
              Warning: This will remove all {selectedIds.size} selected recipes from your Favorites collection.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button variant="outline" onClick={() => setBulkDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmBulkRemove}
              disabled={deleting}
              className="gap-2"
            >
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Removing...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>Confirm Remove ({selectedIds.size})</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
