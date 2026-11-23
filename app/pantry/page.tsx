"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Package,
  Barcode,
  Plus,
  Trash2,
  Edit2,
  Loader2,
  AlertCircle,
  PackageOpen,
  Sparkles,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";

type PantryItem = {
  id: string;
  name: string;
  quantity: string | null;
  barcode: string | null;
  created_at: string;
};

function PantryContent() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Manual Add Form State
  const [manualName, setManualName] = useState("");
  const [manualQuantity, setManualQuantity] = useState("");
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Barcode Form State
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeSubmitting, setBarcodeSubmitting] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);

  // Edit Modal State
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshItems = useCallback(() => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const res = await fetch("/api/v1/pantry");
        if (!res.ok) throw new Error("Failed to load pantry");
        const data = await res.json();
        if (active) setItems(data.items ?? []);
      } catch {
        if (active) toast.error("Could not load pantry items");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  // Handle Manual Add
  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualName.trim()) {
      toast.error("Item name is required");
      return;
    }

    setManualSubmitting(true);
    try {
      const res = await fetch("/api/v1/pantry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: manualName.trim(),
          quantity: manualQuantity.trim() ? manualQuantity.trim() : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to add item");

      toast.success(`Added "${data.item.name}" to pantry`);
      setManualName("");
      setManualQuantity("");
      refreshItems();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to add item";
      toast.error(msg);
    } finally {
      setManualSubmitting(false);
    }
  }

  // Handle Barcode Lookup Add (FR-11)
  async function handleBarcodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = barcodeInput.trim();
    if (!/^\d{8,14}$/.test(cleaned)) {
      setBarcodeError("Barcode must be between 8 and 14 digits");
      return;
    }

    setBarcodeSubmitting(true);
    setBarcodeError(null);

    try {
      const res = await fetch("/api/v1/pantry/barcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: cleaned }),
      });

      const data = await res.json();
      if (!res.ok) {
        // Show message and keep manual form usable
        const message =
          data.error?.message || "Product not found. Type the item name instead.";
        setBarcodeError(message);
        toast.info(message);
        return;
      }

      toast.success(`Found and added "${data.item.name}" to pantry`);
      setBarcodeInput("");
      refreshItems();
    } catch {
      const msg = "Unable to reach product database. Type the item name instead.";
      setBarcodeError(msg);
      toast.info(msg);
    } finally {
      setBarcodeSubmitting(false);
    }
  }

  // Handle Edit Submit
  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    if (!editName.trim()) {
      toast.error("Item name is required");
      return;
    }

    setEditSubmitting(true);
    try {
      const res = await fetch(`/api/v1/pantry/${encodeURIComponent(editingItem.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          quantity: editQuantity.trim() ? editQuantity.trim() : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to update item");

      toast.success("Pantry item updated");
      setEditingItem(null);
      refreshItems();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update item";
      toast.error(msg);
    } finally {
      setEditSubmitting(false);
    }
  }

  // Handle Delete
  async function handleDelete(id: string, name: string) {
    try {
      const res = await fetch(`/api/v1/pantry/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete item");
      toast.success(`Removed "${name}" from pantry`);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete item";
      toast.error(msg);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Package className="size-7 text-primary" />
            <span>Pantry Inventory</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Keep track of ingredients you already have at home so they are automatically subtracted from your grocery list.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/grocery">
            <Button variant="outline" className="gap-2 shadow-2xs">
              <ShoppingCart className="size-4" />
              <span>Grocery List</span>
            </Button>
          </Link>
          <Link href="/suggestions#pantry">
            <Button variant="outline" className="gap-2 shadow-2xs">
              <Sparkles className="size-4 text-amber-500" />
              <span>What Can I Cook?</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Add Items Grid: Manual & Barcode */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Manual Add Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Plus className="size-4 text-primary" />
              <span>Add Item Manually</span>
            </CardTitle>
            <CardDescription>Type the ingredient name and quantity</CardDescription>
          </CardHeader>
          <form onSubmit={handleManualSubmit}>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="manual-name">
                  Ingredient Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="manual-name"
                  type="text"
                  placeholder="e.g. Soy Sauce, Olive Oil, Rice..."
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  required
                  maxLength={100}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-qty">Quantity / Measure (optional)</Label>
                <Input
                  id="manual-qty"
                  type="text"
                  placeholder="e.g. 500g, 2 cups, 1 bottle..."
                  value={manualQuantity}
                  onChange={(e) => setManualQuantity(e.target.value)}
                  maxLength={50}
                />
              </div>
            </CardContent>
            <CardFooter className="border-t pt-4">
              <Button type="submit" disabled={manualSubmitting} className="w-full gap-2">
                {manualSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Adding...</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-4" />
                    <span>Add to Pantry</span>
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>

        {/* Barcode Add Card (FR-11) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Barcode className="size-4 text-primary" />
              <span>Lookup by Barcode</span>
            </CardTitle>
            <CardDescription>
              Enter an 8 to 14 digit barcode number to look up packaged products via Open Food Facts
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleBarcodeSubmit}>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="barcode-number">
                  Barcode Number <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="barcode-number"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 4800016644804"
                  value={barcodeInput}
                  onChange={(e) => {
                    setBarcodeInput(e.target.value);
                    if (barcodeError) setBarcodeError(null);
                  }}
                  required
                />
              </div>

              {barcodeError && (
                <div
                  className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive"
                  role="alert"
                >
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span>{barcodeError}</span>
                </div>
              )}
            </CardContent>
            <CardFooter className="border-t pt-4">
              <Button
                type="submit"
                variant="outline"
                disabled={barcodeSubmitting || !barcodeInput.trim()}
                className="w-full gap-2"
              >
                {barcodeSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Looking up barcode...</span>
                  </>
                ) : (
                  <>
                    <Barcode className="size-4" />
                    <span>Find & Add Product</span>
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>

      {/* Pantry Items List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center justify-between">
            <span>In Your Pantry ({items.length})</span>
          </CardTitle>
          <CardDescription>
            These items will be checked when generating your weekly grocery list.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex min-h-[20vh] items-center justify-center p-6">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="size-5 animate-spin" />
                <span>Loading pantry...</span>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center space-y-2">
              <PackageOpen className="size-8 mx-auto text-muted-foreground" />
              <h3 className="text-sm font-semibold">Your pantry is empty</h3>
              <p className="text-xs text-muted-foreground">
                Add staples like salt, oil, or pantry cans above to keep your grocery list accurate.
              </p>
            </div>
          ) : (
            <div className="divide-y rounded-md border text-sm">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1 pr-4">
                    <p className="font-semibold text-foreground truncate">{item.name}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      {item.quantity && <span>Qty: {item.quantity}</span>}
                      {item.barcode && (
                        <span className="font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded">
                          {item.barcode}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        setEditingItem(item);
                        setEditName(item.name);
                        setEditQuantity(item.quantity ?? "");
                      }}
                      aria-label={`Edit ${item.name}`}
                    >
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDelete(item.id, item.name)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Item Dialog */}
      <Dialog open={editingItem !== null} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Pantry Item</DialogTitle>
            <DialogDescription>Update the name or quantity of this ingredient.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-item-name">Ingredient Name</Label>
              <Input
                id="edit-item-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                maxLength={100}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-item-qty">Quantity / Measure</Label>
              <Input
                id="edit-item-qty"
                value={editQuantity}
                onChange={(e) => setEditQuantity(e.target.value)}
                maxLength={50}
                placeholder="e.g. 500g, 2 cans..."
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingItem(null)}
                disabled={editSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editSubmitting} className="gap-2">
                {editSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

export default function PantryPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading pantry...</span>
          </div>
        </main>
      }
    >
      <PantryContent />
    </Suspense>
  );
}
