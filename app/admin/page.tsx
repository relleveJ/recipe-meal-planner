"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Users,
  Bookmark,
  CalendarDays,
  Mail,
  Activity,
  RefreshCw,
  Loader2,
  AlertCircle,
  Search,
  X,
  Server,
} from "lucide-react";
import { PaginationControls } from "@/components/pagination-controls";

type DailyRow = {
  day: string;
  users: number;
  saved_recipes: number;
  meal_plans: number;
  emails_sent: number;
  api_calls: number;
};

type ProviderRow = {
  provider: string;
  calls: number;
};

type ReportsData = {
  days: number;
  totals: {
    users: number;
    savedRecipes: number;
    mealPlans: number;
    emailsSent: number;
    apiCalls: number;
  };
  apiByProvider: ProviderRow[];
  daily: DailyRow[];
};

const PROVIDER_LABELS: Record<string, string> = {
  themealdb: "TheMealDB",
  thecocktaildb: "TheCocktailDB",
  usda: "USDA FoodData",
  openfoodfacts: "Open Food Facts",
  "open-meteo": "Open-Meteo",
};

const DAILY_PAGE_SIZE = 7;

export default function AdminOverviewPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Filters & pagination
  const [daysWindow, setDaysWindow] = useState<string>("14");
  const [activityFilter, setActivityFilter] = useState<string>("all");
  const [dateSearch, setDateSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    let active = true;

    async function loadReports() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/v1/admin/reports?days=${encodeURIComponent(daysWindow)}`);
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error?.message || "Failed to load admin metrics");
        }
        const json = await res.json();
        if (active) {
          setData(json);
          setCurrentPage(1);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Error loading reports");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadReports();

    return () => {
      active = false;
    };
  }, [daysWindow, refreshKey]);

  if (loading && !data) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-primary" />
          <span>Loading admin metrics...</span>
        </div>
      </main>
    );
  }

  if (error && !data) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto size-8 text-destructive" />
          <h2 className="text-lg font-semibold text-destructive">Failed to Load Reports</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button onClick={() => setRefreshKey((k) => k + 1)} variant="outline" size="sm">
            Try Again
          </Button>
        </div>
      </main>
    );
  }

  const filteredDaily = (data?.daily ?? []).filter((row) => {
    if (dateSearch.trim() && !row.day.includes(dateSearch.trim())) {
      return false;
    }
    if (activityFilter === "active") {
      return (
        row.users > 0 ||
        row.saved_recipes > 0 ||
        row.meal_plans > 0 ||
        row.emails_sent > 0 ||
        row.api_calls > 0
      );
    }
    if (activityFilter === "emails") return row.emails_sent > 0;
    if (activityFilter === "api") return row.api_calls > 0;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredDaily.length / DAILY_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedDaily = filteredDaily.slice(
    (safePage - 1) * DAILY_PAGE_SIZE,
    safePage * DAILY_PAGE_SIZE
  );

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 py-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Reports &amp; Metrics</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor new members, saved favorites, meal plans, emails delivered, and external API calls.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRefreshKey((k) => k + 1)}
          disabled={loading}
          className="gap-2 text-xs"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Data</span>
        </Button>
      </div>

      {/* Totals Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Card className="shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>Total Members</span>
              <Users className="size-4 text-blue-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {data?.totals.users.toLocaleString() ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-[11px] text-muted-foreground">Registered profiles</p>
          </CardContent>
        </Card>

        <Card className="shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>Saved Recipes</span>
              <Bookmark className="size-4 text-amber-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {data?.totals.savedRecipes.toLocaleString() ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-[11px] text-muted-foreground">Member favorites</p>
          </CardContent>
        </Card>

        <Card className="shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>Meal Plans</span>
              <CalendarDays className="size-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {data?.totals.mealPlans.toLocaleString() ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-[11px] text-muted-foreground">Weekly plan instances</p>
          </CardContent>
        </Card>

        <Card className="shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>Emails Sent</span>
              <Mail className="size-4 text-indigo-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {data?.totals.emailsSent.toLocaleString() ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-[11px] text-muted-foreground">Delivered via Gmail SMTP</p>
          </CardContent>
        </Card>

        <Card className="shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="p-4 pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>API Calls</span>
              <Activity className="size-4 text-rose-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {data?.totals.apiCalls.toLocaleString() ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-[11px] text-muted-foreground">Logged external calls</p>
          </CardContent>
        </Card>
      </div>

      {/* External API Provider Breakdown */}
      {data?.apiByProvider && data.apiByProvider.length > 0 && (
        <Card className="shadow-2xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Server className="size-4 text-primary" />
              <span>External API Usage Breakdown</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Cumulative server-side requests logged per external provider.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {data.apiByProvider.map((p) => (
                <div
                  key={p.provider}
                  className="inline-flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-1.5 text-xs"
                >
                  <span className="font-medium text-foreground">
                    {PROVIDER_LABELS[p.provider] ?? p.provider}
                  </span>
                  <Badge variant="secondary" className="font-mono text-[11px]">
                    {p.calls.toLocaleString()}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Daily Activity Table with Filter, Search & Pagination */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">Daily Activity Breakdown</CardTitle>
              <CardDescription>
                Daily counts aggregated by Philippine time (UTC+8).
              </CardDescription>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-44">
                <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  type="text"
                  placeholder="Filter date (YYYY-MM-DD)"
                  value={dateSearch}
                  onChange={(e) => {
                    setDateSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-8 pl-8 pr-7 text-xs"
                />
                {dateSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateSearch("");
                      setCurrentPage(1);
                    }}
                    aria-label="Clear date filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <Select
                value={activityFilter}
                onValueChange={(val) => {
                  if (val) {
                    setActivityFilter(val);
                    setCurrentPage(1);
                  }
                }}
              >
                <SelectTrigger className="w-36 h-8 text-xs">
                  <SelectValue placeholder="Activity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Days</SelectItem>
                  <SelectItem value="active">Active Days Only</SelectItem>
                  <SelectItem value="emails">Days with Emails</SelectItem>
                  <SelectItem value="api">Days with API Calls</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={daysWindow}
                onValueChange={(val) => {
                  if (val) setDaysWindow(val);
                }}
              >
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue placeholder="Range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="14">Last 14 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredDaily.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">
              No activity records match the selected filters.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-md border text-xs">
                <table className="w-full text-left">
                  <thead className="bg-muted text-muted-foreground border-b font-medium">
                    <tr>
                      <th className="p-2.5 sm:px-4">Date</th>
                      <th className="p-2.5 sm:px-4 text-right">New Members</th>
                      <th className="p-2.5 sm:px-4 text-right">Saved Recipes</th>
                      <th className="p-2.5 sm:px-4 text-right">Meal Plans</th>
                      <th className="p-2.5 sm:px-4 text-right">Emails Sent</th>
                      <th className="p-2.5 sm:px-4 text-right">External API Calls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-mono">
                    {paginatedDaily.map((row) => (
                      <tr key={row.day} className="hover:bg-muted/40 transition-colors">
                        <td className="p-2.5 sm:px-4 font-sans font-medium text-foreground">
                          {row.day}
                        </td>
                        <td className="p-2.5 sm:px-4 text-right">
                          {row.users > 0 ? (
                            <span className="font-semibold text-blue-600 dark:text-blue-400">
                              +{row.users}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="p-2.5 sm:px-4 text-right">
                          {row.saved_recipes > 0 ? (
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              +{row.saved_recipes}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="p-2.5 sm:px-4 text-right">
                          {row.meal_plans > 0 ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              +{row.meal_plans}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="p-2.5 sm:px-4 text-right">
                          {row.emails_sent > 0 ? (
                            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                              +{row.emails_sent}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="p-2.5 sm:px-4 text-right">
                          {row.api_calls > 0 ? (
                            <span className="font-semibold text-foreground">
                              {row.api_calls}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PaginationControls
                currentPage={safePage}
                totalItems={filteredDaily.length}
                pageSize={DAILY_PAGE_SIZE}
                itemLabel="days"
                onPageChange={setCurrentPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
