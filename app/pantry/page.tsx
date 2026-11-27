"use client";

import { useEffect, useState, useCallback, useRef, useSyncExternalStore, Suspense } from "react";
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
  Search,
  Camera,
  Check,
  X,
  Flame,
  ShieldAlert,
  Lightbulb,
  ImageUp,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { PaginationControls } from "@/components/pagination-controls";
import { findProductAllergens } from "@/lib/diet";

type PantryItem = {
  id: string;
  name: string;
  quantity: string | null;
  barcode: string | null;
  created_at: string;
};

type BarcodeProductPreview = {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null;
  caloriesPer100g: number | null;
  allergens: string[];
};

type BarcodeDetectorInstance = {
  detect: (source: HTMLVideoElement | ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
};

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorInstance;

const SAMPLE_BARCODES = [
  { label: "Barilla Penne", code: "8076800195057" },
  { label: "Heinz Beans", code: "5000157024671" },
  { label: "Nutella", code: "3017620422003" },
  { label: "Coca-Cola", code: "5449000000996" },
  { label: "Nescafé Classic", code: "7613035848529" },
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

const PANTRY_PAGE_SIZE = 8;

const emptySubscribe = () => () => {};
function getBarcodeDetectorSupport() {
  return typeof window !== "undefined" && "BarcodeDetector" in window;
}
function getCameraScannerSupport() {
  return (
    typeof window !== "undefined" &&
    "BarcodeDetector" in window &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

function PantryContent() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [userAllergens, setUserAllergens] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchFilter, setSearchFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Manual Add Form State
  const [manualName, setManualName] = useState("");
  const [manualQuantity, setManualQuantity] = useState("");
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Open Food Facts Dual Lookup (Barcode OR Product Name) State
  const [offQuery, setOffQuery] = useState("");
  const [offLookingUp, setOffLookingUp] = useState(false);
  const [offSaving, setOffSaving] = useState(false);
  const [offError, setOffError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<BarcodeProductPreview[]>([]);
  const [previewProduct, setPreviewProduct] = useState<BarcodeProductPreview | null>(null);
  const [previewName, setPreviewName] = useState("");
  const [previewQuantity, setPreviewQuantity] = useState("");

  // Camera & Image Upload Scanner State (Native Browser BarcodeDetector)
  const detectorSupported = useSyncExternalStore(
    emptySubscribe,
    getBarcodeDetectorSupport,
    () => false
  );
  const cameraSupported = useSyncExternalStore(
    emptySubscribe,
    getCameraScannerSupport,
    () => false
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [imageScanning, setImageScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);

  // Quick Staple Adding State
  const [quickAdding, setQuickAdding] = useState<string | null>(null);

  // Edit & Delete Modal State
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<PantryItem | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshItems = useCallback(() => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [pantryRes, profileRes] = await Promise.all([
          fetch("/api/v1/pantry"),
          fetch("/api/v1/profile").catch(() => null),
        ]);

        if (!pantryRes.ok) throw new Error("Failed to load pantry");
        const data = await pantryRes.json();
        if (active) setItems(data.items ?? []);

        if (active && profileRes && profileRes.ok) {
          const profData = await profileRes.json();
          if (Array.isArray(profData?.profile?.allergens)) {
            setUserAllergens(profData.profile.allergens);
          }
        }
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
      setCurrentPage(1);
      refreshItems();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to add item";
      toast.error(msg);
    } finally {
      setManualSubmitting(false);
    }
  }

  function selectProductForPreview(product: BarcodeProductPreview) {
    setPreviewProduct(product);
    setPreviewName(product.name);
    setPreviewQuantity(product.quantity ?? "");
    setOffError(null);
  }

  // Dual Lookup: Numeric 8-14 digits => Barcode lookup; Text => Product Name search
  async function performOpenFoodFactsLookup(rawInput: string) {
    const cleaned = rawInput.trim();
    if (!cleaned) return;

    const isNumericOnly = /^\d+$/.test(cleaned);
    const isValidBarcode = /^\d{8,14}$/.test(cleaned);

    if (isNumericOnly && !isValidBarcode) {
      setOffError("Barcode must be between 8 and 14 digits, or enter a product name (2+ letters).");
      setPreviewProduct(null);
      setSearchResults([]);
      return;
    }

    if (!isNumericOnly && cleaned.length < 2) {
      setOffError("Enter at least 2 characters to search by product name.");
      setPreviewProduct(null);
      setSearchResults([]);
      return;
    }

    setOffLookingUp(true);
    setOffError(null);
    setPreviewProduct(null);
    setSearchResults([]);

    try {
      if (isValidBarcode) {
        const res = await fetch(
          `/api/v1/pantry/barcode?code=${encodeURIComponent(cleaned)}`
        );
        const data = await res.json();

        if (!res.ok || !data.product) {
          setOffError(
            data.error?.message ||
              "Product not found in Open Food Facts. Try searching by product name or add manually."
          );
          return;
        }

        selectProductForPreview(data.product as BarcodeProductPreview);
      } else {
        const res = await fetch(
          `/api/v1/pantry/barcode?q=${encodeURIComponent(cleaned)}`
        );
        const data = await res.json();

        if (!res.ok) {
          setOffError(data.error?.message || "Could not search Open Food Facts.");
          return;
        }

        const list: BarcodeProductPreview[] = data.products ?? [];
        if (list.length === 0) {
          setOffError(
            `No packaged products matched "${cleaned}". Try a broader brand/product name or add manually.`
          );
          return;
        }

        setSearchResults(list);
      }
    } catch {
      setOffError("Unable to reach Open Food Facts. You can add the item manually instead.");
    } finally {
      setOffLookingUp(false);
    }
  }

  async function handleOffSubmit(e: React.FormEvent) {
    e.preventDefault();
    await performOpenFoodFactsLookup(offQuery);
  }

  // Confirm & Add Looked-Up Product to Pantry
  async function handleConfirmOffAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!previewProduct) return;
    if (!previewName.trim()) {
      toast.error("Please enter an ingredient name");
      return;
    }

    const validBarcode = /^\d{8,14}$/.test(previewProduct.barcode)
      ? previewProduct.barcode
      : null;

    setOffSaving(true);
    try {
      const res = await fetch("/api/v1/pantry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: previewName.trim(),
          quantity: previewQuantity.trim() ? previewQuantity.trim() : null,
          barcode: validBarcode,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to add item");

      toast.success(`Added "${data.item.name}" to pantry`);
      setPreviewProduct(null);
      setPreviewName("");
      setPreviewQuantity("");
      setSearchResults([]);
      setOffQuery("");
      setCurrentPage(1);
      refreshItems();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save item";
      toast.error(msg);
    } finally {
      setOffSaving(false);
    }
  }

  // Decode Barcode from Uploaded Image File
  async function handleBarcodeImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;
    if (!DetectorCtor) {
      toast.error("Barcode image detection is not supported in this browser.");
      return;
    }

    setImageScanning(true);
    setOffError(null);
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const detector = new DetectorCtor({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"],
      });
      const codes = await detector.detect(bitmap);
      const raw = codes[0]?.rawValue?.trim();

      if (!raw || !/^\d{8,14}$/.test(raw)) {
        setOffError(
          "No valid 8–14 digit barcode was detected in that image. Try a clearer photo or type the product name."
        );
        return;
      }

      setOffQuery(raw);
      toast.success(`Detected barcode: ${raw}`);
      await performOpenFoodFactsLookup(raw);
    } catch {
      setOffError("Could not read barcode from that image. Try typing the digits or product name.");
    } finally {
      bitmap?.close();
      setImageScanning(false);
    }
  }

  // Camera Barcode Scanning Loop
  useEffect(() => {
    if (!scannerOpen) return;

    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    async function startCamera() {
      setScannerError(null);
      try {
        const DetectorCtor = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
        ).BarcodeDetector;
        if (!DetectorCtor) {
          setScannerError("Camera barcode detection is not supported in this browser.");
          return;
        }

        const detector = new DetectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"],
        });

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const scanFrame = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              const raw = codes[0]?.rawValue?.trim();
              if (raw && /^\d{8,14}$/.test(raw)) {
                setOffQuery(raw);
                setScannerOpen(false);
                toast.success(`Scanned barcode: ${raw}`);
                performOpenFoodFactsLookup(raw);
                return;
              }
            }
          } catch {
            // Ignore transient frame detection errors
          }
          rafId = requestAnimationFrame(scanFrame);
        };

        rafId = requestAnimationFrame(scanFrame);
      } catch {
        setScannerError(
          "Could not access camera. Check permissions, upload a barcode photo, or search by product name."
        );
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannerOpen]);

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
      setCurrentPage(1);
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

  // Confirm Single Delete
  async function confirmSingleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/pantry/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete item");
      toast.success(`Removed "${deleteTarget.name}" from pantry`);
      setItems((prev) => {
        const next = prev.filter((i) => i.id !== deleteTarget.id);
        const filteredLen = next.filter((i) =>
          i.name.toLowerCase().includes(searchFilter.trim().toLowerCase())
        ).length;
        const maxPage = Math.max(1, Math.ceil(filteredLen / PANTRY_PAGE_SIZE));
        setCurrentPage((p) => Math.min(p, maxPage));
        return next;
      });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTarget.id);
        return next;
      });
      setDeleteTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete item";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  // Confirm Bulk Delete
  async function confirmBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setDeleting(true);
    try {
      const results = await Promise.all(
        ids.map((id) =>
          fetch(`/api/v1/pantry/${encodeURIComponent(id)}`, { method: "DELETE" })
        )
      );
      const removedSet = new Set(ids.filter((_, idx) => results[idx].ok));
      if (removedSet.size === 0) throw new Error("Failed to delete selected items");

      setItems((prev) => {
        const next = prev.filter((i) => !removedSet.has(i.id));
        const filteredLen = next.filter((i) =>
          i.name.toLowerCase().includes(searchFilter.trim().toLowerCase())
        ).length;
        const maxPage = Math.max(1, Math.ceil(filteredLen / PANTRY_PAGE_SIZE));
        setCurrentPage((p) => Math.min(p, maxPage));
        return next;
      });
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      toast.success(`Removed ${removedSet.size} pantry item${removedSet.size === 1 ? "" : "s"}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete selected items";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  // Filtered & Paginated Pantry Items
  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchFilter.trim().toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PANTRY_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = filteredItems.slice(
    (safePage - 1) * PANTRY_PAGE_SIZE,
    safePage * PANTRY_PAGE_SIZE
  );

  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedIds.has(i.id));

  function toggleSelectAllFiltered() {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of filteredItems) next.delete(item.id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of filteredItems) next.add(item.id);
        return next;
      });
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const existingItemNames = new Set(items.map((i) => i.name.trim().toLowerCase()));
  const matchedProfileAllergens = previewProduct
    ? findProductAllergens(previewProduct, userAllergens)
    : [];

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 py-8 sm:p-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Package className="size-7 text-primary" />
            <span>Pantry Inventory</span>
            {!loading && (
              <Badge variant="secondary" className="text-xs font-medium">
                {items.length} stocked
              </Badge>
            )}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track ingredients you have at home so they are automatically subtracted from your weekly grocery list.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/grocery">
            <Button variant="outline" className="group gap-2 shadow-2xs hover:border-primary/40 hover:bg-primary/5">
              <ShoppingCart className="size-4 transition-transform duration-200 group-hover:scale-110" />
              <span>Grocery List</span>
            </Button>
          </Link>
          <Link href="/suggestions#pantry">
            <Button variant="outline" className="group gap-2 shadow-2xs hover:border-amber-500/40 hover:bg-amber-500/5">
              <Sparkles className="size-4 text-amber-500 transition-transform duration-200 group-hover:rotate-12" />
              <span>What Can I Cook?</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* 1-Click Quick Add Common Staples */}
      <Card className="border-border/80 shadow-2xs bg-muted/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="size-4 text-amber-500" />
            <span>Quick-Add Kitchen Staples</span>
          </CardTitle>
          <CardDescription>
            Tap any everyday staple to add it to your pantry in one click.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {COMMON_STAPLES.map((staple) => {
              const isAdded = existingItemNames.has(staple.name.toLowerCase());
              return (
                <Button
                  key={staple.name}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={quickAdding === staple.name}
                  onClick={() => handleQuickAddStaple(staple.name, staple.quantity)}
                  className={`gap-1.5 text-xs transition-all duration-200 hover:-translate-y-px ${
                    isAdded
                      ? "border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10"
                      : "hover:border-primary/50 hover:bg-primary/5"
                  }`}
                >
                  {quickAdding === staple.name ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : isAdded ? (
                    <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Plus className="size-3 text-primary" />
                  )}
                  <span className="font-medium">{staple.name}</span>
                  <span className="text-[10px] text-muted-foreground font-normal">
                    ({staple.quantity})
                  </span>
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Main 2-Column Balanced Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* LEFT COLUMN: Add Manually + Open Food Facts Lookup */}
        <div className="space-y-6 lg:col-span-5">
          {/* Manual Add Card */}
          <Card className="border-border/80 transition-shadow duration-200 hover:shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Plus className="size-4 text-primary" />
                <span>Add Item Manually</span>
              </CardTitle>
              <CardDescription>
                Best for fresh produce, bulk goods, or simple recipe ingredients.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleManualSubmit}>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="manual-name">
                    Ingredient Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    ref={manualInputRef}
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

          {/* Dual Lookup: Barcode OR Packaged Product Search (Open Food Facts) */}
          <Card className="border-border/80 transition-shadow duration-200 hover:shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Barcode className="size-4 text-primary" />
                <span>Lookup by Barcode or Product (Open Food Facts)</span>
              </CardTitle>
              <CardDescription className="mt-1">
                Search by product name (no scanner needed) or enter/scan an 8–14 digit barcode to check nutrition, allergens, and package size.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Hidden File Input for Barcode Photo Upload */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleBarcodeImageUpload}
                className="hidden"
                aria-label="Upload barcode image"
              />

              <form onSubmit={handleOffSubmit} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="off-lookup-input">
                    Barcode or Product Name <span className="text-destructive">*</span>
                  </Label>

                  <div className="flex items-center gap-1">
                    {detectorSupported && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={imageScanning}
                        onClick={() => fileInputRef.current?.click()}
                        className="gap-1 text-xs text-primary hover:bg-primary/10"
                      >
                        {imageScanning ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <ImageUp className="size-3.5" />
                        )}
                        <span>Upload Photo</span>
                      </Button>
                    )}
                    {cameraSupported && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setScannerOpen(true)}
                        className="gap-1 text-xs text-primary hover:bg-primary/10"
                      >
                        <Camera className="size-3.5" />
                        <span>Scan Camera</span>
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      id="off-lookup-input"
                      type="text"
                      placeholder="e.g. Nutella, Barilla Penne, or 8076800195057"
                      value={offQuery}
                      onChange={(e) => {
                        setOffQuery(e.target.value);
                        if (offError) setOffError(null);
                      }}
                      className="pr-8 text-sm"
                      required
                    />
                    {offQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setOffQuery("");
                          setOffError(null);
                          setSearchResults([]);
                          setPreviewProduct(null);
                        }}
                        aria-label="Clear lookup input"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>

                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={offLookingUp || !offQuery.trim()}
                    className="gap-1.5 shrink-0"
                  >
                    {offLookingUp ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Search className="size-4" />
                    )}
                    <span>Look Up</span>
                  </Button>
                </div>
              </form>

              {/* Lookup Error + Helpful Manual Fallback */}
              {offError && (
                <div
                  className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive space-y-2 animate-in fade-in duration-200"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span>{offError}</span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      if (!/^\d+$/.test(offQuery.trim())) {
                        setManualName(offQuery.trim());
                      }
                      manualInputRef.current?.focus();
                    }}
                    className="text-xs bg-background hover:bg-muted text-foreground"
                  >
                    Type item name manually instead
                  </Button>
                </div>
              )}

              {/* Product Name Search Results List */}
              {searchResults.length > 0 && !previewProduct && (
                <div className="space-y-2 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Select a packaged product ({searchResults.length} found):</span>
                    <button
                      type="button"
                      onClick={() => setSearchResults([])}
                      className="text-xs hover:text-foreground cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y rounded-lg border bg-background">
                    {searchResults.map((prod) => {
                      const hits = findProductAllergens(prod, userAllergens);
                      return (
                        <button
                          key={prod.barcode}
                          type="button"
                          onClick={() => selectProductForPreview(prod)}
                          className="w-full p-2.5 text-left hover:bg-muted/60 cursor-pointer transition-colors flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground truncate">
                              {prod.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-muted-foreground">
                              {prod.brand && <span className="truncate max-w-[140px]">{prod.brand}</span>}
                              {prod.quantity && <span>• {prod.quantity}</span>}
                              {prod.caloriesPer100g !== null && (
                                <span>• {Math.round(prod.caloriesPer100g)} kcal/100g</span>
                              )}
                            </div>
                            {hits.length > 0 && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-destructive">
                                <AlertTriangle className="size-3" />
                                Contains {hits.join(", ")}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">
                            {prod.barcode}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Product Preview & Customize Before Saving */}
              {previewProduct && (
                <form
                  onSubmit={handleConfirmOffAdd}
                  className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                        Product Ready to Add
                      </p>
                      <p className="text-xs text-muted-foreground font-mono">
                        UPC: {previewProduct.barcode}
                        {previewProduct.brand ? ` • ${previewProduct.brand}` : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => setPreviewProduct(null)}
                      aria-label="Back or dismiss preview"
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>

                  {/* Profile Allergen Match Warning */}
                  {matchedProfileAllergens.length > 0 && (
                    <div
                      className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive flex items-start gap-2"
                      role="alert"
                    >
                      <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Allergen Profile Warning</p>
                        <p className="text-[11px] mt-0.5 capitalize">
                          Matches your saved allergens: {matchedProfileAllergens.join(", ")}.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Nutrition & Allergen Badges */}
                  {(previewProduct.caloriesPer100g !== null ||
                    previewProduct.allergens.length > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {previewProduct.caloriesPer100g !== null && (
                        <Badge variant="secondary" className="text-[10px] gap-1">
                          <Flame className="size-3 text-orange-500" />
                          <span>{Math.round(previewProduct.caloriesPer100g)} kcal / 100g</span>
                        </Badge>
                      )}
                      {previewProduct.allergens.slice(0, 4).map((allergen) => (
                        <Badge
                          key={allergen}
                          variant="outline"
                          className="text-[10px] gap-1 border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10 capitalize"
                        >
                          <ShieldAlert className="size-3" />
                          <span>{allergen}</span>
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="space-y-1">
                      <Label htmlFor="preview-name" className="text-xs">
                        Save to Pantry As
                      </Label>
                      <Input
                        id="preview-name"
                        type="text"
                        value={previewName}
                        onChange={(e) => setPreviewName(e.target.value)}
                        required
                        maxLength={100}
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="preview-qty" className="text-xs">
                        Quantity / Package Size
                      </Label>
                      <Input
                        id="preview-qty"
                        type="text"
                        placeholder="e.g. 500 g"
                        value={previewQuantity}
                        onChange={(e) => setPreviewQuantity(e.target.value)}
                        maxLength={50}
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                    <Lightbulb className="size-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <span>
                      Tip: Simplify brand names (e.g. &ldquo;Penne Pasta&rdquo;) so grocery subtraction and recipe matching work accurately.
                    </span>
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={offSaving}
                      className="flex-1 gap-1.5 text-xs"
                    >
                      {offSaving ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Plus className="size-3.5" />
                          <span>Confirm &amp; Add</span>
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewProduct(null)}
                      className="text-xs"
                    >
                      {searchResults.length > 0 ? "Back" : "Cancel"}
                    </Button>
                  </div>
                </form>
              )}

              {/* Sample Barcodes for Quick Testing */}
              <div className="space-y-1.5 pt-3 border-t text-xs">
                <span className="text-muted-foreground font-medium text-[11px]">
                  Quick-test sample barcodes (no scanner needed):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_BARCODES.map((sample) => (
                    <button
                      key={sample.code}
                      type="button"
                      onClick={() => {
                        setOffQuery(sample.code);
                        performOpenFoodFactsLookup(sample.code);
                      }}
                      className="text-[11px] px-2 py-1 rounded-md border bg-muted/40 hover:bg-muted text-foreground cursor-pointer transition-all duration-200 hover:border-primary/40 hover:-translate-y-px"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: In Your Pantry List & Pagination */}
        <Card className="border-border/80 lg:col-span-7">
          <CardHeader className="border-b pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <span>In Your Pantry</span>
                  <Badge variant="outline" className="text-xs font-mono">
                    {items.length}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Automatically subtracted from your weekly grocery list.
                </CardDescription>
              </div>

              {items.length > 0 && (
                <div className="relative w-full sm:w-60">
                  <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    type="text"
                    placeholder="Filter pantry items..."
                    value={searchFilter}
                    onChange={(e) => {
                      setSearchFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-8 pl-8 pr-7 text-xs"
                  />
                  {searchFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchFilter("");
                        setCurrentPage(1);
                      }}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-4">
            {loading ? (
              <div className="flex min-h-[28vh] items-center justify-center p-6">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin text-primary" />
                  <span>Loading pantry...</span>
                </div>
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border border-dashed p-10 text-center space-y-2.5">
                <PackageOpen className="size-9 mx-auto text-muted-foreground/70" />
                <h3 className="text-sm font-semibold">Your pantry is empty</h3>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Use the quick staples above, add an ingredient manually, or search Open Food Facts by product name or barcode.
                </p>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground space-y-2">
                <p>No pantry items match &quot;{searchFilter}&quot;.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    setSearchFilter("");
                    setCurrentPage(1);
                  }}
                >
                  Clear filter
                </Button>
              </div>
            ) : (
              <>
                {/* Select All & Bulk Delete Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2 mb-3 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer select-none font-medium">
                    <Checkbox
                      checked={allFilteredSelected}
                      onCheckedChange={toggleSelectAllFiltered}
                      aria-label="Select all pantry items"
                    />
                    <span>
                      Select All ({filteredItems.filter((i) => selectedIds.has(i.id)).length} of{" "}
                      {filteredItems.length})
                    </span>
                  </label>
                  {selectedIds.size > 0 && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      onClick={() => setBulkDeleteOpen(true)}
                      className="gap-1"
                    >
                      <Trash2 className="size-3.5" />
                      <span>Delete Selected ({selectedIds.size})</span>
                    </Button>
                  )}
                </div>

                <div className="divide-y rounded-lg border text-sm overflow-hidden">
                  {paginatedItems.map((item) => {
                    const isSelected = selectedIds.has(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`group flex items-center justify-between p-3.5 transition-colors duration-150 ${
                          isSelected ? "bg-primary/5" : "hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelectOne(item.id)}
                            aria-label={`Select ${item.name}`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-foreground truncate transition-colors group-hover:text-primary">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
                              {item.quantity && (
                                <Badge variant="secondary" className="text-[11px] font-normal px-2 py-0 h-5">
                                  Qty: {item.quantity}
                                </Badge>
                              )}
                              {item.barcode && (
                                <span className="font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded border">
                                  UPC: {item.barcode}
                                </span>
                              )}
                            </div>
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
                            className="hover:bg-primary/10 hover:text-primary"
                          >
                            <Edit2 className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete item"
                            aria-label={`Delete ${item.name}`}
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <PaginationControls
                  currentPage={safePage}
                  totalItems={filteredItems.length}
                  pageSize={PANTRY_PAGE_SIZE}
                  itemLabel="items"
                  onPageChange={setCurrentPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Camera Barcode Scanner Dialog */}
      <Dialog open={scannerOpen} onOpenChange={setScannerOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="size-5 text-primary" />
              <span>Scan Product Barcode</span>
            </DialogTitle>
            <DialogDescription>
              Point your camera at an EAN or UPC barcode. Detection runs automatically.
            </DialogDescription>
          </DialogHeader>

          {scannerError ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-xs text-destructive flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{scannerError}</span>
            </div>
          ) : (
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-black">
              <video
                ref={videoRef}
                muted
                playsInline
                className="size-full object-cover"
              />
              <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-dashed border-primary/80" />
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setScannerOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single Delete Warning Dialog */}
      <Dialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Remove Pantry Item?</span>
            </DialogTitle>
            <DialogDescription>
              Warning: Removing &quot;{deleteTarget?.name}&quot; from your pantry means it will no longer be subtracted from your weekly grocery list.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmSingleDelete}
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
                  <span>Delete Item</span>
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
              <span>Delete {selectedIds.size} Selected Pantry Items?</span>
            </DialogTitle>
            <DialogDescription>
              Warning: This will permanently remove {selectedIds.size} item{selectedIds.size === 1 ? "" : "s"} from your pantry inventory and update your grocery list calculations.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button variant="outline" onClick={() => setBulkDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmBulkDelete}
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
        <main className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center p-6">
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
