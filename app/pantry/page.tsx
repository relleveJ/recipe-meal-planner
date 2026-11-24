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
  Info,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { toast } from "sonner";

type PantryItem = {
  id: string;
  name: string;
  quantity: string | null;
  barcode: string | null;
  created_at: string;
};

const SAMPLE_BARCODES = [
  { label: "🍝 Barilla Penne", code: "8076800195057" },
  { label: "🥫 Heinz Baked Beans", code: "5000157024671" },
  { label: "🍫 Nutella", code: "3017620422003" },
  { label: "🥤 Coca-Cola", code: "5449000000996" },
  { label: "☕ Nescafé Classic", code: "7613035848529" },
] as const;

const COMMON_STAPLES = [
  { name: "Olive Oil", quantity: "1 bottle" },
  { name: "Garlic", quantity: "1 bulb" },
  { name: "Soy Sauce", quantity: "500ml" },
  { name: "Salt & Black Pepper", quantity: "1 set" },
  { name: "Eggs", quantity: "12 pcs" },
  { name: "White Rice", quantity: "1 kg" },
  { name: "All-Purpose Flour", quantity: "1 kg" },
  { name: "Butter", quantity: "200g" },
  { name: "Onions", quantity: "3 pcs" },
] as const;

const PANTRY_PAGE_SIZE = 10;

function PantryContent() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchFilter, setSearchFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Manual Add Form State
  const [manualName, setManualName] = useState("");
  const [manualQuantity, setManualQuantity] = useState("");
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Barcode Form State
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeSubmitting, setBarcodeSubmitting] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);

  // Quick Staple Adding State
  const [quickAdding, setQuickAdding] = useState<string | null>(null);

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

  // Handle Barcode Lookup Add
  async function performBarcodeLookup(code: string) {
    const cleaned = code.trim();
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
        const message =
          data.error?.message || "Product not found in Open Food Facts. Type the item name instead.";
        setBarcodeError(message);
        toast.info(message);
        return;
      }

      toast.success(`Found & added "${data.item.name}" to pantry!`);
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

  async function handleBarcodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    await performBarcodeLookup(barcodeInput);
  }

  // 1-Click Quick Add Common Staples
  async function handleQuickAddStaple(name: string, quantity: string) {
    setQuickAdding(name);
    try {
      const res = await fetch("/api/v1/pantry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, quantity }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to add staple");

      toast.success(`Added "${name}" to pantry`);
      refreshItems();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to add staple";
      toast.error(msg);
    } finally {
      setQuickAdding(null);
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

  // Filtered & Paginated Pantry Items
  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchFilter.trim().toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PANTRY_PAGE_SIZE));
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * PANTRY_PAGE_SIZE,
    currentPage * PANTRY_PAGE_SIZE
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 py-8 sm:p-6">
      {/* Page Header */}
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

      {/* 1-Click Quick Add Common Staples Section */}
      <Card className="border-border/80 shadow-2xs bg-muted/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="size-4 text-amber-500" />
            <span>1-Click Quick Add: Common Kitchen Staples</span>
          </CardTitle>
          <CardDescription>
            Click any staple below to immediately add it to your pantry inventory without typing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {COMMON_STAPLES.map((staple) => (
              <Button
                key={staple.name}
                type="button"
                variant="outline"
                size="sm"
                disabled={quickAdding === staple.name}
                onClick={() => handleQuickAddStaple(staple.name, staple.quantity)}
                className="gap-1.5 text-xs hover:border-primary/50 hover:bg-primary/5 transition-all"
              >
                {quickAdding === staple.name ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Plus className="size-3 text-primary" />
                )}
                <span className="font-medium">{staple.name}</span>
                <span className="text-[10px] text-muted-foreground font-normal">({staple.quantity})</span>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Add Items Grid: Manual & Barcode */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Manual Add Card */}
        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Plus className="size-4 text-primary" />
              <span>Add Item Manually</span>
            </CardTitle>
            <CardDescription>Type the ingredient name and optional quantity</CardDescription>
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
                  placeholder="e.g. Soy Sauce, Olive Oil, Brown Sugar..."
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
        <Card className="border-border/80 flex flex-col justify-between">
          <div>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Barcode className="size-4 text-primary" />
                <span>Lookup by Barcode (Open Food Facts)</span>
              </CardTitle>
              <CardDescription>
                Auto-identify packaged food products by entering or scanning their barcode
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Barcode Purpose Callout */}
              <div className="rounded-lg bg-primary/5 border border-primary/20 p-2.5 text-xs text-muted-foreground space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Info className="size-3.5 text-primary" />
                  <span>Why use barcodes?</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Every packaged item (pasta, canned tomatoes, sauces) has an 8–14 digit code. Instead of typing brand names manually, enter the code to automatically fetch the product name and packaging details.
                </p>
              </div>

              <form onSubmit={handleBarcodeSubmit} className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="barcode-number">
                    Barcode Number <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="barcode-number"
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g. 8076800195057"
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
              </form>

              {/* Sample Barcode Chips */}
              <div className="space-y-1 pt-2 border-t text-xs">
                <span className="text-muted-foreground font-medium text-[11px]">Click to Test Sample Barcodes:</span>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {SAMPLE_BARCODES.map((sample) => (
                    <button
                      key={sample.code}
                      type="button"
                      onClick={() => {
                        setBarcodeInput(sample.code);
                        performBarcodeLookup(sample.code);
                      }}
                      className="text-[11px] px-2 py-0.5 rounded border bg-muted/40 hover:bg-muted text-foreground transition-all hover:border-primary/40"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </div>
        </Card>
      </div>

      {/* Pantry Items List & Search Filter */}
      <Card className="border-border/80">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <span>In Your Pantry ({items.length})</span>
              </CardTitle>
              <CardDescription>
                These items are automatically subtracted from your weekly grocery list.
              </CardDescription>
            </div>

            {items.length > 5 && (
              <div className="relative w-full sm:w-60">
                <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Filter pantry items..."
                  value={searchFilter}
                  onChange={(e) => {
                    setSearchFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-8 pl-8 text-xs"
                />
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex min-h-[20vh] items-center justify-center p-6">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="size-5 animate-spin text-primary" />
                <span>Loading pantry...</span>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center space-y-2">
              <PackageOpen className="size-8 mx-auto text-muted-foreground" />
              <h3 className="text-sm font-semibold">Your pantry is empty</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Use the 1-click staple buttons above or scan a barcode to add spices, oils, and pantry staples.
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
              No pantry items match &quot;{searchFilter}&quot;.
            </div>
          ) : (
            <>
              <div className="divide-y rounded-md border text-sm">
                {paginatedItems.map((item) => (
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
                            UPC: {item.barcode}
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
                        title="Edit item"
                        aria-label={`Edit ${item.name}`}
                      >
                        <Edit2 className="size-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDelete(item.id, item.name)}
                        title="Delete item"
                        aria-label={`Delete ${item.name}`}
                        className="hover:text-destructive"
                      >
                        <Trash2 className="size-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 mt-2">
                  <p className="text-xs text-muted-foreground">
                    Showing <span className="font-semibold text-foreground">{(currentPage - 1) * PANTRY_PAGE_SIZE + 1}</span>–
                    <span className="font-semibold text-foreground">{Math.min(filteredItems.length, currentPage * PANTRY_PAGE_SIZE)}</span> of{" "}
                    <span className="font-semibold text-foreground">{filteredItems.length}</span> items
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="gap-1 text-xs h-8"
                    >
                      <ChevronLeft className="size-4" />
                      <span>Previous</span>
                    </Button>
                    <span className="text-xs px-2 font-medium">
                      {currentPage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="gap-1 text-xs h-8"
                    >
                      <span>Next</span>
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Edit Modal */}
      <Dialog open={editingItem !== null} onOpenChange={(o) => !o && setEditingItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Pantry Item</DialogTitle>
            <DialogDescription>Update the name or quantity of this ingredient</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">
                Ingredient Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="edit-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                maxLength={100}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-qty">Quantity / Measure (optional)</Label>
              <Input
                id="edit-qty"
                type="text"
                value={editQuantity}
                onChange={(e) => setEditQuantity(e.target.value)}
                maxLength={50}
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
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
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Loading pantry...</span>
          </div>
        </main>
      }
    >
      <PantryContent />
    </Suspense>
  );
}
