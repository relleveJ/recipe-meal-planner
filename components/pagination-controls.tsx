"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

type PaginationControlsProps = {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  scrollToTop?: number | null;
};

/**
 * Shared numbered pagination bar matching the Recipes page pattern.
 */
export function PaginationControls({
  currentPage,
  totalItems,
  pageSize,
  itemLabel = "items",
  onPageChange,
  scrollToTop = null,
}: PaginationControlsProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = Math.min(totalItems, (safePage - 1) * pageSize + 1);
  const endItem = Math.min(totalItems, safePage * pageSize);

  const visiblePages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1
  );

  function goTo(page: number) {
    const next = Math.min(Math.max(1, page), totalPages);
    onPageChange(next);
    if (scrollToTop !== null && typeof window !== "undefined") {
      window.scrollTo({ top: scrollToTop, behavior: "smooth" });
    }
  }

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-5 border-t mt-4">
      <p className="text-xs text-muted-foreground order-2 sm:order-1">
        Showing{" "}
        <span className="font-semibold text-foreground">
          {startItem}–{endItem}
        </span>{" "}
        of <span className="font-semibold text-foreground">{totalItems}</span> {itemLabel}
        <span className="mx-1.5 text-border">•</span>
        Page <span className="font-semibold text-foreground">{safePage}</span> of{" "}
        <span className="font-semibold text-foreground">{totalPages}</span>
      </p>

      <div className="flex items-center gap-1.5 order-1 sm:order-2">
        <Button
          variant="outline"
          size="sm"
          disabled={safePage <= 1}
          onClick={() => goTo(safePage - 1)}
          className="gap-1 text-xs h-8 group/prev"
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4 transition-transform duration-200 group-hover/prev:-translate-x-0.5" />
          <span>Previous</span>
        </Button>

        <div className="flex items-center gap-1">
          {visiblePages.map((page, idx, arr) => (
            <div key={page} className="flex items-center">
              {idx > 0 && page - arr[idx - 1] > 1 && (
                <span className="px-1.5 text-xs text-muted-foreground select-none">…</span>
              )}
              <Button
                variant={page === safePage ? "default" : "outline"}
                size="sm"
                className={`size-8 p-0 text-xs transition-all duration-200 ${
                  page === safePage ? "shadow-xs font-semibold" : "hover:border-primary/40"
                }`}
                onClick={() => goTo(page)}
                aria-label={`Page ${page}`}
                aria-current={page === safePage ? "page" : undefined}
              >
                {page}
              </Button>
            </div>
          ))}
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={safePage >= totalPages}
          onClick={() => goTo(safePage + 1)}
          className="gap-1 text-xs h-8 group/next"
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight className="size-4 transition-transform duration-200 group-hover/next:translate-x-0.5" />
        </Button>
      </div>
    </div>
  );
}
