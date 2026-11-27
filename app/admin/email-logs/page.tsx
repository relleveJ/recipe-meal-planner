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
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Mail,
  RefreshCw,
  Loader2,
  CheckCircle2,
  XCircle,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PaginationControls } from "@/components/pagination-controls";

type EmailLog = {
  id: string;
  user_id: string;
  recipient: string;
  subject: string;
  kind: "plan" | "weekly";
  week_start: string;
  status: "sent" | "failed";
  error: string | null;
  created_at: string;
};

const LOGS_PER_PAGE = 15;

export default function AdminEmailLogsPage() {
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // Search & Categorization filters
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    async function loadLogs() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          perPage: String(LOGS_PER_PAGE),
        });
        if (statusFilter !== "all") params.set("status", statusFilter);
        if (kindFilter !== "all") params.set("kind", kindFilter);
        if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());

        const res = await fetch(`/api/v1/admin/email-logs?${params.toString()}`);
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error?.message || "Failed to load email logs");
        }
        const data = await res.json();
        if (active) {
          setLogs(data.logs ?? []);
          setTotal(data.total ?? 0);
        }
      } catch (err) {
        if (active) toast.error(err instanceof Error ? err.message : "Error loading email logs");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadLogs();

    return () => {
      active = false;
    };
  }, [page, statusFilter, kindFilter, debouncedQuery, refreshKey]);

  const hasFilters =
    searchInput.trim() !== "" || statusFilter !== "all" || kindFilter !== "all";

  function resetFilters() {
    setSearchInput("");
    setDebouncedQuery("");
    setStatusFilter("all");
    setKindFilter("all");
    setPage(1);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 py-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Email Logs</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Audit history of all on-demand and automated Sunday 8:00 AM PHT meal plan emails.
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
          <span>Refresh</span>
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Mail className="size-5 text-primary" />
              <span>Delivery Logs ({total})</span>
            </CardTitle>
            <CardDescription>
              Emails sent through Gmail SMTP. Failed emails show the captured error details.
            </CardDescription>
          </div>

          {/* Search & Categorization Bar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center pt-1">
            <div className="relative flex-1">
              <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                type="text"
                placeholder="Search recipient email or subject..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="h-8 pl-8 pr-7 text-xs"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear log search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={kindFilter}
                onValueChange={(val) => {
                  if (val) {
                    setKindFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="plan">On-Demand (Plan)</SelectItem>
                  <SelectItem value="weekly">Scheduled (Weekly)</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  if (val) {
                    setStatusFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="sent">Sent Only</SelectItem>
                  <SelectItem value="failed">Failed Only</SelectItem>
                </SelectContent>
              </Select>

              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={resetFilters}
                  className="gap-1 text-xs h-8 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                  <span>Reset</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {loading && logs.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="size-5 animate-spin text-primary" />
              <span>Loading email logs...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground space-y-2">
              <p>No email delivery logs match your search or filter criteria.</p>
              {hasFilters && (
                <Button variant="outline" size="xs" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-md border text-xs">
                <table className="w-full text-left">
                  <thead className="bg-muted text-muted-foreground border-b font-medium">
                    <tr>
                      <th className="p-3">Sent Time</th>
                      <th className="p-3">Recipient</th>
                      <th className="p-3">Subject</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Week</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Error / Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                        <td className="p-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </td>
                        <td className="p-3 font-mono text-foreground">{log.recipient}</td>
                        <td className="p-3 font-medium text-foreground max-w-xs truncate">
                          {log.subject}
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className="text-[10px] uppercase font-mono">
                            {log.kind}
                          </Badge>
                        </td>
                        <td className="p-3 font-mono text-muted-foreground text-[11px]">
                          {log.week_start}
                        </td>
                        <td className="p-3">
                          {log.status === "sent" ? (
                            <Badge
                              variant="secondary"
                              className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                            >
                              <CheckCircle2 className="size-3" />
                              <span>Sent</span>
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="gap-1">
                              <XCircle className="size-3" />
                              <span>Failed</span>
                            </Badge>
                          )}
                        </td>
                        <td className="p-3 text-[11px] text-destructive max-w-sm truncate">
                          {log.error || <span className="text-muted-foreground">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PaginationControls
                currentPage={page}
                totalItems={total}
                pageSize={LOGS_PER_PAGE}
                itemLabel="logs"
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
