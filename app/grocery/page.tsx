"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Printer,
  Mail,
  Loader2,
  Calendar,
  Sparkles,
  CheckCircle2,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import { mondayOf, addDays } from "@/lib/dates";
import { getIngredientMetadata, getIngredientImageUrl } from "@/lib/ingredient-metadata";

type GroceryItem = {
  key: string;
  name: string;
  quantity: string;
  checked: boolean;
};

function getInitialMonday(): string {
  if (typeof window === "undefined") return "2026-11-23";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return mondayOf(`${y}-${m}-${day}`);
}

function GroceryContent() {
  const [currentMonday, setCurrentMonday] = useState<string>(getInitialMonday);
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [emailing, setEmailing] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadGrocery() {
      try {
        const res = await fetch(`/api/v1/grocery-list?week=${encodeURIComponent(currentMonday)}`);
        if (!res.ok) throw new Error("Failed to load grocery list");
        const data = await res.json();
        if (active) setItems(data.items ?? []);
      } catch {
        if (active) toast.error("Could not load grocery list");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadGrocery();

    return () => {
      active = false;
    };
  }, [currentMonday]);

  // Week navigation
  function handlePrevWeek() {
    setLoading(true);
    setCurrentMonday((prev) => addDays(prev, -7));
  }

  function handleNextWeek() {
    setLoading(true);
    setCurrentMonday((prev) => addDays(prev, 7));
  }

  function handleThisWeek() {
    setLoading(true);
    const todayStr = new Date().toISOString().split("T")[0];
    setCurrentMonday(mondayOf(todayStr));
  }

  // Toggle checkbox (FR-10)
  async function handleToggleCheck(item: GroceryItem, newChecked: boolean) {
    // Optimistic UI update
    setItems((prev) =>
      prev.map((i) => (i.key === item.key ? { ...i, checked: newChecked } : i))
    );

    try {
      const encodedKey = encodeURIComponent(item.key);
      const res = await fetch(`/api/v1/grocery-list/items/${encodedKey}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week: currentMonday,
          checked: newChecked,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to update status");
      }
    } catch {
      // Revert optimistic update
      setItems((prev) =>
        prev.map((i) => (i.key === item.key ? { ...i, checked: !newChecked } : i))
      );
      toast.error("Failed to save check state");
    }
  }

  // Print list (FR-10)
  function handlePrint() {
    window.print();
  }

  // Email me this plan (FR-12)
  async function handleEmailPlan() {
    setEmailing(true);
    try {
      const res = await fetch("/api/v1/emails/send-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week: currentMonday }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Could not send the email");
      }

      toast.success("Meal plan and grocery list emailed to your account!");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "We could not send the email. Please try again.";
      toast.error(msg);
    } finally {
      setEmailing(false);
    }
  }

  const checkedCount = items.filter((i) => i.checked).length;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 py-8 sm:p-6 print:p-0 print:max-w-none">
      {/* Top Header & Actions (hidden in print) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ShoppingCart className="size-7 text-primary" />
            <span>Grocery List</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Auto-generated from your weekly meal plan with pantry staples already subtracted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Email me this plan button (FR-12) */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleEmailPlan}
            disabled={emailing || items.length === 0}
            className="gap-1.5"
          >
            {emailing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Mail className="size-4" />
            )}
            <span>Email me this plan</span>
          </Button>

          {/* Print button (FR-10) */}
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            disabled={items.length === 0}
            className="gap-1.5"
          >
            <Printer className="size-4" />
            <span>Print List</span>
          </Button>

          {/* Link to Pantry */}
          <Link href="/pantry">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Package className="size-4" />
              <span>Pantry Staples</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Week navigation (hidden in print) */}
      <div className="flex items-center justify-between border-b pb-4 print:hidden">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrevWeek} aria-label="Previous week">
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={handleThisWeek}>
            This Week
          </Button>
          <Button variant="outline" size="sm" onClick={handleNextWeek} aria-label="Next week">
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="text-xs font-semibold rounded-md bg-muted px-3 py-1.5">
          Week of {currentMonday}
        </div>
      </div>

      {/* Printable Header (Visible ONLY on print) */}
      <div className="hidden print:block mb-6 border-b pb-4">
        <h1 className="text-2xl font-bold">Recipe and Meal Planner - Grocery List</h1>
        <p className="text-sm text-gray-600">Week of {currentMonday}</p>
      </div>

      {/* Grocery Items List */}
      <Card className="print:border-none print:shadow-none">
        <CardHeader className="print:hidden">
          <CardTitle className="text-lg flex items-center justify-between">
            <span>Ingredients to Buy ({items.length})</span>
            {items.length > 0 && (
              <span className="text-xs font-normal text-muted-foreground">
                {checkedCount} of {items.length} ticked off
              </span>
            )}
          </CardTitle>
          <CardDescription>
            Duplicates are combined and pantry items are automatically subtracted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex min-h-[30vh] items-center justify-center p-8">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
                <span>Generating grocery list...</span>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center space-y-3 print:hidden">
              <Sparkles className="size-8 mx-auto text-muted-foreground" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold">Nothing to buy for this week</h3>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Either no meals are planned for this week, or all needed ingredients are already in your pantry.
                </p>
              </div>
              <Link href="/planner" className="inline-block pt-1">
                <Button size="sm" variant="outline" className="gap-1.5">
                  <Calendar className="size-3.5" />
                  <span>Go to Weekly Planner</span>
                </Button>
              </Link>
            </div>
          ) : (
            <ul className="divide-y rounded-lg border text-sm print:border-none overflow-hidden">
              {items.map((item) => {
                const meta = getIngredientMetadata(item.name);
                const imgUrl = getIngredientImageUrl(item.name);

                return (
                  <li
                    key={item.key}
                    className={`flex items-center justify-between gap-3 p-3 sm:p-3.5 transition-colors ${
                      item.checked ? "bg-muted/40 text-muted-foreground" : "hover:bg-muted/20"
                    }`}
                  >
                    <label
                      htmlFor={`item-${item.key}`}
                      className="flex items-center gap-3 sm:gap-3.5 cursor-pointer flex-1 min-w-0"
                    >
                      <Checkbox
                        id={`item-${item.key}`}
                        checked={item.checked}
                        onCheckedChange={(c) => handleToggleCheck(item, c === true)}
                        className="print:border-black shrink-0"
                      />

                      {/* Ingredient Image Thumbnail */}
                      <div className="relative size-11 sm:size-12 shrink-0 rounded-md overflow-hidden bg-muted/60 border flex items-center justify-center p-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgUrl}
                          alt={item.name}
                          className="size-full object-contain"
                          loading="lazy"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = "none";
                          }}
                        />
                        <Package className="size-4 text-muted-foreground/40 absolute -z-10" />
                      </div>

                      {/* Name, Category Badge & Description */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`font-semibold capitalize truncate ${
                              item.checked ? "line-through text-muted-foreground" : "text-foreground"
                            }`}
                          >
                            {item.name}
                          </span>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                            {meta.category}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                          {meta.description}
                        </p>
                      </div>
                    </label>

                    {item.quantity && (
                      <span className="text-xs font-semibold shrink-0 bg-muted px-2.5 py-1 rounded-md text-foreground">
                        {item.quantity}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
        {items.length > 0 && checkedCount === items.length && (
          <CardFooter className="border-t pt-4 print:hidden">
            <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400 font-medium">
              <CheckCircle2 className="size-4" />
              <span>All grocery items have been checked off!</span>
            </div>
          </CardFooter>
        )}
      </Card>
    </main>
  );
}

export default function GroceryPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading grocery list...</span>
          </div>
        </main>
      }
    >
      <GroceryContent />
    </Suspense>
  );
}
