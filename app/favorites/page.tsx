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
import { Heart, Trash2, Loader2, ArrowRight, UtensilsCrossed, CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";

type FavoriteItem = {
  id: string;
  recipe_id: string;
  title: string;
  image: string | null;
  created_at: string;
};

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchFavorites() {
      try {
        const res = await fetch("/api/v1/favorites");
        if (!res.ok) throw new Error("Failed to load favorites");
        const data = await res.json();
        setFavorites(data.favorites ?? []);
      } catch {
        toast.error("Could not load favorites");
      } finally {
        setLoading(false);
      }
    }

    fetchFavorites();
  }, []);

  async function handleRemove(recipeId: string, title: string) {
    setRemovingId(recipeId);
    try {
      const res = await fetch(`/api/v1/favorites/${encodeURIComponent(recipeId)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove favorite");
      setFavorites((prev) => prev.filter((f) => f.recipe_id !== recipeId));
      toast.success(`Removed "${title}" from favorites`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove favorite";
      toast.error(msg);
    } finally {
      setRemovingId(null);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          <span>Loading your favorites...</span>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Heart className="size-7 fill-destructive text-destructive" />
            <span>Favorite Recipes</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Recipes you have saved for easy planning and quick access.
          </p>
        </div>
        {favorites.length > 0 && (
          <Link href="/recipes">
            <Button variant="outline" size="sm" className="gap-1.5 self-start">
              <span>Find more recipes</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        )}
      </div>

      {favorites.length === 0 ? (
        <Card className="border-dashed p-12 text-center">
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
              <Button className="gap-2">
                <span>Browse Recipes</span>
                <ArrowRight className="size-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {favorites.map((item) => (
            <Card key={item.id} className="flex flex-col overflow-hidden transition-shadow hover:shadow-md">
              {item.image ? (
                <div className="relative aspect-video w-full overflow-hidden bg-muted">
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    className="object-cover"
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
                <CardDescription className="text-xs">
                  Saved on {new Date(item.created_at).toLocaleDateString()}
                </CardDescription>
              </CardHeader>
              <CardFooter className="flex items-center gap-1.5 p-4 pt-2">
                <Link href={`/recipes/${item.recipe_id}`} className="flex-1 min-w-0">
                  <Button variant="outline" size="sm" className="w-full justify-between gap-1 text-xs">
                    <span className="truncate">View</span>
                    <ArrowRight className="size-3 shrink-0" />
                  </Button>
                </Link>
                <AddToPlanDialog
                  recipeId={item.recipe_id}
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
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleRemove(item.recipe_id, item.title)}
                  disabled={removingId === item.recipe_id}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                  aria-label={`Remove ${item.title} from favorites`}
                >
                  {removingId === item.recipe_id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
