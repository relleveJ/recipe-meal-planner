"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Sparkles,
} from "lucide-react";
import { addDays, mondayOf, weekDates } from "@/lib/dates";
import { formatWeekRange, getLocalTodayStr, getRelativeWeekStatus } from "@/components/week-indicator";

type CalendarMonthDialogProps = {
  currentMonday: string;
  onSelectWeek: (mondayDate: string) => void;
  trigger?: React.ReactNode;
};

const emptySubscribe = () => () => {};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarMonthDialog({
  currentMonday,
  onSelectWeek,
  trigger,
}: CalendarMonthDialogProps) {
  const [open, setOpen] = useState(false);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const initialDate = currentMonday ? new Date(currentMonday + "T00:00:00Z") : null;
  const [viewYear, setViewYear] = useState<number>(initialDate ? initialDate.getUTCFullYear() : 2026);
  const [viewMonth, setViewMonth] = useState<number>(initialDate ? initialDate.getUTCMonth() : 0);

  const todayStr = isClient ? getLocalTodayStr() : "";
  const thisWeekMonday = todayStr ? mondayOf(todayStr) : currentMonday;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen && currentMonday) {
      const activeDate = new Date(currentMonday + "T00:00:00Z");
      if (!Number.isNaN(activeDate.getTime())) {
        setViewYear(activeDate.getUTCFullYear());
        setViewMonth(activeDate.getUTCMonth());
      }
    }
    setOpen(nextOpen);
  }

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleSelectWeekPreset(targetMonday: string) {
    const parsed = new Date(targetMonday + "T00:00:00Z");
    if (!Number.isNaN(parsed.getTime())) {
      setViewYear(parsed.getUTCFullYear());
      setViewMonth(parsed.getUTCMonth());
    }
    onSelectWeek(targetMonday);
    setOpen(false);
  }

  const activeWeekDates = new Set(currentMonday ? weekDates(currentMonday) : []);

  const firstDayOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
  const daysInCurrentMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const daysInPrevMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
  const startDayIndex = (firstDayOfMonth.getUTCDay() + 6) % 7;

  type CellData = {
    dateStr: string;
    dayNumber: number;
    isCurrentMonth: boolean;
    isToday: boolean;
    isSelectedWeek: boolean;
    isMonday: boolean;
    isSunday: boolean;
  };

  const cells: CellData[] = [];

  for (let i = startDayIndex - 1; i >= 0; i--) {
    const dayNumber = daysInPrevMonth - i;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonth = viewMonth === 0 ? 12 : viewMonth;
    const dateStr = `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;
    const col = cells.length % 7;
    cells.push({
      dateStr,
      dayNumber,
      isCurrentMonth: false,
      isToday: Boolean(todayStr) && dateStr === todayStr,
      isSelectedWeek: activeWeekDates.has(dateStr),
      isMonday: col === 0,
      isSunday: col === 6,
    });
  }

  for (let d = 1; d <= daysInCurrentMonth; d++) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const col = cells.length % 7;
    cells.push({
      dateStr,
      dayNumber: d,
      isCurrentMonth: true,
      isToday: Boolean(todayStr) && dateStr === todayStr,
      isSelectedWeek: activeWeekDates.has(dateStr),
      isMonday: col === 0,
      isSunday: col === 6,
    });
  }

  const remainingCells = (7 - (cells.length % 7)) % 7;
  const targetTotal = cells.length + remainingCells < 35 ? 35 : cells.length + remainingCells;
  const nextMonthCount = targetTotal - cells.length;

  for (let d = 1; d <= nextMonthCount; d++) {
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 11 ? 1 : viewMonth + 2;
    const dateStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const col = cells.length % 7;
    cells.push({
      dateStr,
      dayNumber: d,
      isCurrentMonth: false,
      isToday: Boolean(todayStr) && dateStr === todayStr,
      isSelectedWeek: activeWeekDates.has(dateStr),
      isMonday: col === 0,
      isSunday: col === 6,
    });
  }

  function handleSelectDay(dateStr: string) {
    const targetMonday = mondayOf(dateStr);
    onSelectWeek(targetMonday);
    setOpen(false);
  }

  const currentMonthName = MONTH_NAMES[viewMonth];
  const weekStatus = getRelativeWeekStatus(currentMonday, todayStr);
  const readableWeekRange = formatWeekRange(currentMonday);
  const nextWeekMonday = thisWeekMonday ? addDays(thisWeekMonday, 7) : "";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button variant="outline" size="sm" className="gap-2 font-medium">
              <CalendarIcon className="size-4 text-primary" />
              <span>
                {initialDate
                  ? `${MONTH_NAMES[initialDate.getUTCMonth()]} ${initialDate.getUTCFullYear()}`
                  : "Calendar"}
              </span>
            </Button>
          )
        }
      />
      <DialogContent className="max-w-md p-5 sm:p-6">
        <DialogHeader className="pb-3 border-b space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <CalendarIcon className="size-5 text-primary" />
              <span>Calendar Navigator</span>
            </DialogTitle>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="xs"
                onClick={() => handleSelectWeekPreset(thisWeekMonday)}
                className="text-xs gap-1 h-7"
              >
                <Sparkles className="size-3 text-primary" />
                <span>This Week</span>
              </Button>
              {nextWeekMonday && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => handleSelectWeekPreset(nextWeekMonday)}
                  className="text-xs h-7"
                >
                  Next Week
                </Button>
              )}
            </div>
          </div>
          <DialogDescription className="text-xs">
            Click any day to open its Monday–Sunday meal plan week.
          </DialogDescription>
        </DialogHeader>

        {/* Active Week Summary Strip */}
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
              Viewing Week
            </p>
            <p className="font-semibold text-foreground truncate">{readableWeekRange}</p>
          </div>
          {weekStatus && (
            <Badge
              variant="outline"
              className={`text-[10px] shrink-0 font-semibold ${
                weekStatus.tone === "current"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : weekStatus.tone === "future"
                    ? "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              {weekStatus.label}
            </Badge>
          )}
        </div>

        {/* Month and Year navigation */}
        <div className="flex items-center justify-between py-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handlePrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </Button>

          <span className="font-bold text-sm sm:text-base">
            {currentMonthName} {viewYear}
          </span>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleNextMonth}
            aria-label="Next month"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 text-center text-xs font-semibold text-muted-foreground pb-1">
          {WEEKDAY_NAMES.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        {/* Days grid with connected active-week band */}
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((cell) => {
            const bandRounding = cell.isSelectedWeek
              ? cell.isMonday
                ? "rounded-l-lg rounded-r-none"
                : cell.isSunday
                  ? "rounded-r-lg rounded-l-none"
                  : "rounded-none"
              : "rounded-lg";

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => handleSelectDay(cell.dateStr)}
                className={`group relative flex h-10 w-full flex-col items-center justify-center text-xs cursor-pointer transition-all ${bandRounding} ${
                  cell.isSelectedWeek
                    ? cell.isToday
                      ? "bg-primary text-primary-foreground font-extrabold ring-2 ring-inset ring-amber-300"
                      : "bg-primary/90 text-primary-foreground font-semibold hover:bg-primary"
                    : cell.isToday
                      ? "border-2 border-primary font-bold text-primary hover:bg-primary/10"
                      : cell.isCurrentMonth
                        ? "text-foreground hover:bg-muted"
                        : "text-muted-foreground/40 hover:bg-muted/40"
                }`}
                title={`Week of ${formatWeekRange(mondayOf(cell.dateStr))}`}
              >
                <span>{cell.dayNumber}</span>
                {cell.isToday && (
                  <span
                    className={`text-[8px] font-bold uppercase tracking-tight leading-none mt-0.5 ${
                      cell.isSelectedWeek ? "text-primary-foreground/90" : "text-primary"
                    }`}
                  >
                    Today
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-primary inline-block" />
              <span>Selected Week</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm border-2 border-primary inline-block" />
              <span>Today</span>
            </span>
          </div>
          <span className="font-mono text-[10px]">Mon {currentMonday}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
