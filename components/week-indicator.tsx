"use client";

import { useSyncExternalStore } from "react";
import { CalendarDays, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { addDays, mondayOf } from "@/lib/dates";

const emptySubscribe = () => () => {};

export function getLocalTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatWeekRange(mondayDate: string): string {
  if (!mondayDate) return "...";
  const sundayDate = addDays(mondayDate, 6);
  const start = new Date(mondayDate + "T00:00:00Z");
  const end = new Date(sundayDate + "T00:00:00Z");
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return mondayDate;

  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();

  const startShort = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  if (sameMonth) {
    const endDay = end.toLocaleDateString("en-US", {
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    return `${startShort} – ${endDay}`;
  }

  if (sameYear) {
    const endMonthDayYear = end.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    return `${startShort} – ${endMonthDayYear}`;
  }

  const startFull = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  const endFull = end.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${startFull} – ${endFull}`;
}

export function getRelativeWeekStatus(
  mondayDate: string,
  todayStr: string,
): { label: string; tone: "current" | "future" | "past" } | null {
  if (!mondayDate || !todayStr) return null;
  const activeMon = new Date(mondayDate + "T00:00:00Z").getTime();
  const currentMon = new Date(mondayOf(todayStr) + "T00:00:00Z").getTime();
  if (Number.isNaN(activeMon) || Number.isNaN(currentMon)) return null;

  const diffWeeks = Math.round((activeMon - currentMon) / (7 * 24 * 60 * 60 * 1000));
  if (diffWeeks === 0) return { label: "This Week", tone: "current" };
  if (diffWeeks === 1) return { label: "Next Week", tone: "future" };
  if (diffWeeks === -1) return { label: "Last Week", tone: "past" };
  if (diffWeeks > 1) return { label: `In ${diffWeeks} weeks`, tone: "future" };
  return { label: `${Math.abs(diffWeeks)} weeks ago`, tone: "past" };
}

type WeekIndicatorProps = {
  currentMonday: string;
  onJumpToThisWeek?: () => void;
};

/**
 * Displays a human-readable Mon–Sun range, relative status badge (This Week / Next Week / Last Week),
 * and an optional quick jump back to the current week.
 */
export function WeekIndicator({ currentMonday, onJumpToThisWeek }: WeekIndicatorProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const todayStr = isClient ? getLocalTodayStr() : "";
  const rangeText = formatWeekRange(currentMonday);
  const status = getRelativeWeekStatus(currentMonday, todayStr);

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border bg-card/80 px-3 py-1.5 text-xs shadow-2xs">
      <CalendarDays className="size-3.5 text-primary shrink-0" />
      <span className="font-semibold text-foreground whitespace-nowrap">
        Week of {rangeText}
      </span>
      {status && (
        <Badge
          variant="outline"
          className={`text-[10px] px-1.5 py-0 h-4 font-semibold ${
            status.tone === "current"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : status.tone === "future"
                ? "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          }`}
        >
          {status.label}
        </Badge>
      )}
      {onJumpToThisWeek && status && status.tone !== "current" && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onJumpToThisWeek}
          className="h-5 px-1.5 text-[11px] gap-1 text-primary hover:text-primary hover:bg-primary/10"
          title="Jump back to this week"
        >
          <RotateCcw className="size-3" />
          <span>Today</span>
        </Button>
      )}
    </div>
  );
}
