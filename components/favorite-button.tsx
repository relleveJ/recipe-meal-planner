"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

type FavoriteButtonProps = {
  recipeId: string;
  title: string;
  image?: string | null;
  initialFavorite?: boolean;
  onToggle?: (isFavorite: boolean) => void;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "xs" | "icon" | "icon-sm";
  showText?: boolean;
  className?: string;
};

export function FavoriteButton({
  recipeId,
  title,
  image,
  initialFavorite = false,
  onToggle,
  variant = "outline",
  size = "sm",
  showText = false,
  className,
}: FavoriteButtonProps) {
  const router = useRouter();
  const [isFavorite, setIsFavorite] = useState(initialFavorite);
  const [prevInitial, setPrevInitial] = useState(initialFavorite);
  const [loading, setLoading] = useState(false);

  // Sync state during render when prop changes (official React pattern)
  if (initialFavorite !== prevInitial) {
    setPrevInitial(initialFavorite);
    setIsFavorite(initialFavorite);
  }

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    // Check if user is signed in
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      toast.info("Please sign in to save favorite recipes");
      router.push("/login");
      return;
    }

    setLoading(true);
    try {
      if (isFavorite) {
        // Remove from favorites
        const res = await fetch(`/api/v1/favorites/${encodeURIComponent(recipeId)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          if (res.status === 404) {
            setIsFavorite(false);
            onToggle?.(false);
            return;
          }
          throw new Error(err?.error?.message || "Failed to remove favorite");
        }
        setIsFavorite(false);
        onToggle?.(false);
        toast.success(`Removed "${title}" from favorites`);
      } else {
        // Add to favorites
        const res = await fetch("/api/v1/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recipeId, title, image }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          if (res.status === 400 && err?.error?.message?.toLowerCase().includes("already")) {
            setIsFavorite(true);
            onToggle?.(true);
            toast.info(`"${title}" is already in your favorites`);
            return;
          }
          throw new Error(err?.error?.message || "Failed to add favorite");
        }
        setIsFavorite(true);
        onToggle?.(true);
        toast.success(`Added "${title}" to favorites`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not update favorites";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleClick}
      disabled={loading}
      className={`group/fav transition-all duration-200 hover:bg-destructive/10 hover:border-destructive/30 ${className ?? ""}`}
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Heart
          className={`size-4 transition-transform duration-200 group-hover/fav:scale-110 ${
            isFavorite ? "fill-destructive text-destructive" : "text-muted-foreground group-hover/fav:text-destructive"
          }`}
        />
      )}
      {showText && (
        <span className="ml-1 text-xs">
          {isFavorite ? "Favorited" : "Favorite"}
        </span>
      )}
    </Button>
  );
}
