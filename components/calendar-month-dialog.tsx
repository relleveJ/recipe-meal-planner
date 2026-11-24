"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Sparkles,
} from "lucide-react";
import { mondayOf, weekDates } from "@/lib/dates";

type CalendarMonthDialogProps = {
  currentMonday: string;
  onSelectWeek: (mondayDate: string) => void;
  trigger?: React.ReactNode;
};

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

  // Initialize view to the month of the current selected week
  const initialDate = currentMonday ? new Date(currentMonday + "T00:00:00Z") : new Date();
  const [viewYear, setViewYear] = useState<number>(initialDate.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getUTCMonth());

  // Today string (UTC)
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const thisWeekMonday = mondayOf(todayStr);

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

  function handleJumpToday() {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onSelectWeek(thisWeekMonday);
    setOpen(false);
  }

  // Active week dates set for quick lookup
  const activeWeekDates = new Set(currentMonday ? weekDates(currentMonday) : []);

  // Build grid of 42 cells (6 rows x 7 days)
  const firstDayOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
  const daysInCurrentMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const daysInPrevMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

  // 0 = Mon, 6 = Sun
  const startDayIndex = (firstDayOfMonth.getUTCDay() + 6) % 7;

  type CellData = {
    dateStr: string;
    dayNumber: number;
    isCurrentMonth: boolean;
    isToday: boolean;
    isSelectedWeek: boolean;
  };

  const cells: CellData[] = [];

  // Previous month overflow days
  for (let i = startDayIndex - 1; i >= 0; i--) {
    const dayNumber = daysInPrevMonth - i;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonth = viewMonth === 0 ? 12 : viewMonth;
    const dateStr = `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;
    cells.push({
      dateStr,
      dayNumber,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelectedWeek: activeWeekDates.has(dateStr),
    });
  }

  // Current month days
  for (let d = 1; d <= daysInCurrentMonth; d++) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({
      dateStr,
      dayNumber: d,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isSelectedWeek: activeWeekDates.has(dateStr),
    });
  }

  // Next month overflow days to fill up to 35 or 42 cells
  const remainingCells = (7 - (cells.length % 7)) % 7;
  const targetTotal = cells.length + remainingCells < 35 ? 35 : cells.length + remainingCells;
  const nextMonthCount = targetTotal - cells.length;

  for (let d = 1; d <= nextMonthCount; d++) {
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 11 ? 1 : viewMonth + 2;
    const dateStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({
      dateStr,
      dayNumber: d,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelectedWeek: activeWeekDates.has(dateStr),
    });
  }

  function handleSelectDay(dateStr: string) {
    const targetMonday = mondayOf(dateStr);
    onSelectWeek(targetMonday);
    setOpen(false);
  }

  const currentMonthName = MONTH_NAMES[viewMonth];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button variant="outline" size="sm" className="gap-2 font-medium">
              <CalendarIcon className="size-4 text-primary" />
              <span>
                {MONTH_NAMES[initialDate.getUTCMonth()]} {initialDate.getUTCFullYear()}
              </span>
            </Button>
          )
        }
      />
      <DialogContent className="max-w-md p-5 sm:p-6">
        <DialogHeader className="pb-3 border-b space-y-1">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <CalendarIcon className="size-5 text-primary" />
              <span>Calendar Navigator</span>
            </DialogTitle>
            <Button
              variant="secondary"
              size="xs"
              onClick={handleJumpToday}
              className="text-xs gap-1 h-7"
            >
              <Sparkles className="size-3 text-primary" />
              <span>Jump to Today</span>
            </Button>
          </div>
          <DialogDescription className="text-xs">
            Click any day to jump directly to its 7-day meal plan week.
          </DialogDescription>
        </DialogHeader>

        {/* Month and Year navigation */}
        <div className="flex items-center justify-between py-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handlePrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </Button>

          <div className="flex items-center gap-2">
            <span className="font-bold text-sm sm:text-base">
              {currentMonthName} {viewYear}
            </span>
          </div>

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
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground pb-1">
          {WEEKDAY_NAMES.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => handleSelectDay(cell.dateStr)}
                className={`group relative flex h-10 w-full flex-col items-center justify-center rounded-md text-xs transition-all ${
                  cell.isSelectedWeek
                    ? "bg-primary text-primary-foreground font-bold shadow-xs hover:bg-primary/90"
                    : cell.isToday
                    ? "border-2 border-primary font-bold text-foreground hover:bg-muted"
                    : cell.isCurrentMonth
                    ? "text-foreground hover:bg-muted"
                    : "text-muted-foreground/40 hover:bg-muted/40"
                }`}
                title={`Week of ${mondayOf(cell.dateStr)}`}
              >
                <span>{cell.dayNumber}</span>
                {cell.isToday && !cell.isSelectedWeek && (
                  <span className="absolute bottom-1 size-1 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>

        {/* Footer legend */}
        <div className="flex items-center justify-between pt-3 border-t text-[11px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-sm bg-primary inline-block" />
            <span>Active Week</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-sm border-2 border-primary inline-block" />
            <span>Today</span>
          </div>
          <div className="font-mono text-muted-foreground">
            Week of {currentMonday}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
