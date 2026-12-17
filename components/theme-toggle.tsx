"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const emptySubscribe = () => () => {};

type ThemeChoice = "light" | "dark" | "system";

const THEME_OPTIONS: Array<{
  value: ThemeChoice;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

type ThemeToggleProps = {
  variant?: "dropdown" | "segmented";
  className?: string;
};

/**
 * Animated theme switcher supporting Light, Dark, and System modes.
 * Persists preference via next-themes (localStorage) without hydration flicker.
 */
export function ThemeToggle({ variant = "dropdown", className = "" }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  function applyTheme(nextTheme: ThemeChoice) {
    if (typeof document !== "undefined") {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!prefersReducedMotion) {
        const root = document.documentElement;
        root.classList.add("theme-transitioning");
        if (transitionTimerRef.current !== null) {
          window.clearTimeout(transitionTimerRef.current);
        }
        transitionTimerRef.current = window.setTimeout(() => {
          root.classList.remove("theme-transitioning");
          transitionTimerRef.current = null;
        }, 360);
      }
    }

    setTheme(nextTheme);
    setOpen(false);
  }

  const activeChoice: ThemeChoice =
    mounted && (theme === "light" || theme === "dark" || theme === "system") ? theme : "system";
  const isDark = mounted && resolvedTheme === "dark";

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Theme preference"
        className={`inline-flex items-center gap-1 rounded-lg border bg-muted/60 p-1 ${className}`}
      >
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
          const isSelected = mounted && activeChoice === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => applyTheme(value)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-all duration-200 ${
                isSelected
                  ? "bg-background text-foreground shadow-xs ring-1 ring-border/70"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/50"
              }`}
            >
              <Icon
                className={`size-3.5 transition-transform duration-300 ${
                  isSelected && value === "light"
                    ? "text-amber-500 rotate-12"
                    : isSelected && value === "dark"
                      ? "text-sky-400 -rotate-12"
                      : isSelected
                        ? "text-primary scale-105"
                        : ""
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Switch color theme"
        aria-expanded={open}
        aria-haspopup="menu"
        title={
          mounted
            ? `Theme: ${activeChoice === "system" ? `System (${isDark ? "Dark" : "Light"})` : activeChoice}`
            : "Switch color theme"
        }
        className="relative size-8 overflow-hidden rounded-lg border border-transparent hover:border-border/80 hover:bg-muted/80"
      >
        <Sun
          className={`size-4 text-amber-500 transition-all duration-300 ease-out motion-reduce:transition-none ${
            mounted && !isDark
              ? "rotate-0 scale-100 opacity-100"
              : "-rotate-90 scale-0 opacity-0"
          }`}
        />
        <Moon
          className={`size-4 text-sky-400 absolute transition-all duration-300 ease-out motion-reduce:transition-none ${
            isDark
              ? "rotate-0 scale-100 opacity-100"
              : "rotate-90 scale-0 opacity-0"
          }`}
        />
        <span className="sr-only">Toggle theme</span>
      </Button>

      {open && (
        <div
          role="menu"
          aria-label="Theme options"
          className="absolute right-0 mt-2 w-40 origin-top-right rounded-xl border bg-popover/95 p-1.5 text-popover-foreground shadow-lg backdrop-blur-md z-50 animate-in fade-in zoom-in-95 duration-150"
        >
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const isSelected = activeChoice === value;
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => applyTheme(value)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-popover-foreground hover:bg-muted"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon
                    className={`size-3.5 ${
                      value === "light"
                        ? "text-amber-500"
                        : value === "dark"
                          ? "text-sky-400"
                          : "text-muted-foreground"
                    }`}
                  />
                  <span>{label}</span>
                </span>
                {isSelected && <Check className="size-3.5 text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
