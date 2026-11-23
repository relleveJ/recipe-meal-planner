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
import {
  Users,
  Bookmark,
  CalendarDays,
  Mail,
  Activity,
  RefreshCw,
  Loader2,
  AlertCircle,
} from "lucide-react";

type DailyRow = {
  day: string;
  users: number;
  saved_recipes: number;
  meal_plans: number;
  emails_sent: number;
  api_calls: number;
};

type ReportsData = {
  totals: {
    users: number;
    savedRecipes: number;
    mealPlans: number;
    emailsSent: number;
    apiCalls: number;
  };
  daily: DailyRow[];
};

export default function AdminOverviewPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadReports() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/v1/admin/reports");
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error?.message || "Failed to load admin metrics");
        }
        const json = await res.json();
        if (active) setData(json);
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
  }, [refreshKey]);

  if (loading && !data) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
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

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Reports & Metrics</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time totals and 14-day aggregated activity metrics across all system modules (FR-25).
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
        <Card className="shadow-2xs">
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

        <Card className="shadow-2xs">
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

        <Card className="shadow-2xs">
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

        <Card className="shadow-2xs">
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

        <Card className="shadow-2xs">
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

      {/* 14-Day Activity Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">14-Day Daily Activity Breakdown</CardTitle>
          <CardDescription>
            Daily activity counts aggregated by Philippine time (UTC+8).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!data?.daily || data.daily.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">No activity records found.</p>
          ) : (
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
                  {data.daily.map((row) => (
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
          )}
        </CardContent>
      </Card>
    </main>
  );
}
