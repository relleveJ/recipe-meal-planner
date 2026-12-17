"use client";

import { useRef, useState } from "react";
import { Minus, Plus, Pencil, Users, Loader2, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  DEFAULT_BASE_SERVINGS,
  MAX_SERVINGS,
  MIN_SERVINGS,
  SERVING_PRESETS,
  clampServings,
  formatServingNumber,
  scaleRecipeIngredients,
  validateServingsInput,
} from "@/lib/serving-scale";

type IngredientInput = {
  name: string;
  measure: string;
};

type ServingSelectorProps = {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  ingredients?: IngredientInput[];
  baseServings?: number;
  loadingIngredients?: boolean;
  showIngredientsPreview?: boolean;
};

/**
 * Interactive Serving Selector supporting -/+ stepper controls, quick presets (1, 2, 4, 6),
 * a dedicated Custom numeric input (1-20 with decimal support), and optional live ingredient scaling.
 */
export function ServingSelector({
  id = "servings-selector",
  value,
  onChange,
  label = "Servings",
  description = "Choose a quick preset or enter a custom amount (1–20 servings).",
  disabled = false,
  ingredients,
  baseServings = DEFAULT_BASE_SERVINGS,
  loadingIngredients = false,
  showIngredientsPreview = false,
}: ServingSelectorProps) {
  const [customExpanded, setCustomExpanded] = useState(false);
  const customInputRef = useRef<HTMLInputElement>(null);

  const validation = validateServingsInput(value);
  const numericCurrent = validation.value ?? MIN_SERVINGS;
  const clampedCurrent = clampServings(numericCurrent);

  const matchedPreset = SERVING_PRESETS.find(
    (preset) => validation.valid && Math.abs(preset - clampedCurrent) < 0.001,
  );
  const showCustomInput = customExpanded || matchedPreset === undefined;

  function handlePresetClick(preset: number) {
    setCustomExpanded(false);
    onChange(String(preset));
  }

  function handleStep(delta: -1 | 1) {
    const base = validation.valid ? numericCurrent : clampedCurrent;
    const next = clampServings(base + delta);
    setCustomExpanded(!SERVING_PRESETS.some((p) => p === next));
    onChange(formatServingNumber(next));
  }

  function handleOpenCustom() {
    setCustomExpanded(true);
    window.requestAnimationFrame(() => {
      customInputRef.current?.focus();
      customInputRef.current?.select();
    });
  }

  function handleCustomChange(raw: string) {
    // Allow digits and at most one decimal dot while typing
    const sanitized = raw.replace(/,/g, ".");
    if (sanitized !== "" && !/^\d*\.?\d*$/.test(sanitized)) {
      return;
    }
    setCustomExpanded(true);
    onChange(sanitized);
  }

  function handleCustomBlur() {
    if (!value.trim()) {
      onChange(String(MIN_SERVINGS));
      return;
    }
    if (validation.valid && validation.value !== null) {
      const formatted = formatServingNumber(validation.value);
      onChange(formatted);
      if (SERVING_PRESETS.some((p) => Math.abs(p - validation.value!) < 0.001)) {
        setCustomExpanded(false);
      }
    }
  }

  const scaledIngredients =
    showIngredientsPreview && ingredients && ingredients.length > 0
      ? scaleRecipeIngredients(
          ingredients,
          baseServings,
          validation.valid ? clampedCurrent : baseServings,
        )
      : [];

  return (
    <div className="space-y-3">
      {/* Header Label + Live Stepper Display */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <Label htmlFor={id} className="text-sm font-medium flex items-center gap-1.5">
            <Users className="size-3.5 text-primary" />
            <span>{label}</span>
          </Label>
          {description && (
            <p className="text-[11px] text-muted-foreground leading-snug">{description}</p>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg border bg-card p-0.5 shadow-2xs">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => handleStep(-1)}
            disabled={disabled || (validation.valid && clampedCurrent <= MIN_SERVINGS)}
            aria-label="Decrease servings"
            className="size-7 rounded-md"
          >
            <Minus className="size-3.5" />
          </Button>
          <div
            className="min-w-[3.75rem] px-2 text-center text-sm font-bold tabular-nums text-foreground"
            aria-live="polite"
          >
            {validation.valid ? formatServingNumber(clampedCurrent) : value || "—"}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => handleStep(1)}
            disabled={disabled || (validation.valid && clampedCurrent >= MAX_SERVINGS)}
            aria-label="Increase servings"
            className="size-7 rounded-md"
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Quick Presets (1, 2, 4, 6) + Custom Option */}
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Quick serving presets">
        {SERVING_PRESETS.map((preset) => {
          const isActive = !customExpanded && matchedPreset === preset;
          return (
            <Button
              key={preset}
              type="button"
              size="sm"
              variant={isActive ? "default" : "outline"}
              disabled={disabled}
              onClick={() => handlePresetClick(preset)}
              aria-pressed={isActive}
              className={`h-8 text-xs font-semibold tabular-nums ${
                isActive ? "shadow-xs" : "hover:border-primary/40"
              }`}
            >
              {preset}
            </Button>
          );
        })}
        <Button
          type="button"
          size="sm"
          variant={showCustomInput ? "default" : "outline"}
          disabled={disabled}
          onClick={handleOpenCustom}
          aria-pressed={showCustomInput}
          className={`h-8 gap-1 px-2 text-xs font-semibold ${
            showCustomInput ? "shadow-xs" : "hover:border-primary/40"
          }`}
        >
          <Pencil className="size-3" />
          <span className="truncate">Custom</span>
        </Button>
      </div>

      {/* Dedicated Custom Input */}
      {showCustomInput && (
        <div className="space-y-1.5 rounded-lg border bg-muted/35 p-2.5 animate-in fade-in duration-150">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
              Custom serving amount
            </Label>
            <Badge variant="outline" className="text-[10px] font-mono">
              1 – 20 (decimals ok)
            </Badge>
          </div>
          <Input
            ref={customInputRef}
            id={id}
            type="text"
            inputMode="decimal"
            disabled={disabled}
            value={value}
            onChange={(e) => handleCustomChange(e.target.value)}
            onBlur={handleCustomBlur}
            placeholder="e.g. 3 or 1.5"
            aria-invalid={!validation.valid}
            className="h-9 bg-background font-medium tabular-nums"
          />
          {!validation.valid && validation.error && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {validation.error}
            </p>
          )}
        </div>
      )}

      {/* Live Scaled Ingredients Preview */}
      {showIngredientsPreview && (loadingIngredients || scaledIngredients.length > 0) && (
        <div className="rounded-lg border bg-muted/25 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Utensils className="size-3 text-primary" />
              <span>Scaled Ingredients</span>
            </span>
            <span className="text-[11px] text-muted-foreground">
              for{" "}
              <strong className="text-foreground">
                {validation.valid ? formatServingNumber(clampedCurrent) : baseServings}
              </strong>{" "}
              {(validation.valid ? clampedCurrent : baseServings) === 1 ? "serving" : "servings"}
            </span>
          </div>

          {loadingIngredients ? (
            <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin text-primary" />
              <span>Loading recipe ingredients...</span>
            </div>
          ) : (
            <ul className="max-h-32 overflow-y-auto divide-y divide-border/60 text-xs pr-1">
              {scaledIngredients.map((ing, idx) => (
                <li key={`${ing.name}-${idx}`} className="flex items-center justify-between gap-2 py-1">
                  <span className="text-foreground truncate">{ing.name}</span>
                  <span className="font-mono text-[11px] font-medium text-primary shrink-0">
                    {ing.scaledMeasure || "As needed"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
