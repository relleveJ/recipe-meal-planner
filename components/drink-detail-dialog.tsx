"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CalendarPlus, GlassWater, Loader2, Utensils } from "lucide-react";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";
import type { DrinkSummary } from "@/lib/services/thecocktaildb";

/**
 * Hook to fetch full drink preparation details, ingredients, and measures on demand.
 */
export function useDrinkDetail() {
  const [viewingDrink, setViewingDrink] = useState<DrinkSummary | null>(null);
  const [loading, setLoading] = useState(false);

  async function openDrink(drink: DrinkSummary) {
    setViewingDrink(drink);
    if (drink.instructions && drink.ingredients) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/v1/suggestions/drinks?id=${encodeURIComponent(drink.id)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.drink) {
          setViewingDrink(data.drink);
        }
      }
    } catch {
      // Fall back to the summary info already loaded
    } finally {
      setLoading(false);
    }
  }

  return {
    viewingDrink,
    loading,
    openDrink,
    closeDrink: () => setViewingDrink(null),
  };
}

type DrinkDetailDialogProps = {
  drink: DrinkSummary | null;
  loading: boolean;
  onClose: () => void;
};

/**
 * Modal showing non-alcoholic drink ingredients, measures, preparation steps, and Add to Planner.
 */
export function DrinkDetailDialog({ drink, loading, onClose }: DrinkDetailDialogProps) {
  return (
    <Dialog open={drink !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GlassWater className="size-5 text-blue-500" />
            <span>{drink?.name}</span>
          </DialogTitle>
          <DialogDescription>
            {drink?.category || "Non-Alcoholic Beverage"} • {drink?.glass || "Highball glass"}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {drink?.image && (
              <div className="relative aspect-video w-full rounded-lg overflow-hidden border">
                <Image
                  src={drink.image}
                  alt={drink.name}
                  fill
                  sizes="400px"
                  className="object-cover"
                  unoptimized
                />
              </div>
            )}

            {drink?.ingredients && drink.ingredients.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1.5">
                  <Utensils className="size-3.5 text-primary" />
                  <span>Ingredients</span>
                </Label>
                <ul className="divide-y rounded-lg border bg-muted/20 text-xs">
                  {drink.ingredients.map((ing, idx) => (
                    <li
                      key={`${ing.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="font-medium text-foreground">{ing.name}</span>
                      <span className="text-muted-foreground font-mono">
                        {ing.measure || "To taste"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {drink?.instructions ? (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase">
                  Preparation
                </Label>
                <p className="text-sm text-foreground bg-muted/40 p-3 rounded-lg leading-relaxed whitespace-pre-line">
                  {drink.instructions}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Mix fresh ingredients with ice and garnish as desired.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <AddToPlanDialog
                recipeId={`drink-${drink?.id}`}
                recipeTitle={drink?.name || "Drink"}
                onSuccess={onClose}
                trigger={
                  <Button size="sm" className="gap-2">
                    <CalendarPlus className="size-4" />
                    <span>Add to Planner</span>
                  </Button>
                }
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
