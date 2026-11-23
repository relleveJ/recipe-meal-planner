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
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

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

export default function AdminEmailLogsPage() {
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [refreshKey, setRefreshKey] = useState(0);
  const perPage = 50;

  useEffect(() => {
    let active = true;

    async function loadLogs() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          perPage: String(perPage),
        });
        if (statusFilter !== "all") {
          params.set("status", statusFilter);
        }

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
  }, [page, statusFilter, refreshKey]);

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Email Logs</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Audit history of all on-demand and automated weekly meal plan emails (FR-26).
          </p>
        </div>
        <div className="flex items-center gap-3">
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
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Mail className="size-5 text-primary" />
            <span>Delivery Logs ({total})</span>
          </CardTitle>
          <CardDescription>
            Emails sent through Gmail SMTP. Failed emails display the captured error message.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading && logs.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="size-5 animate-spin" />
              <span>Loading email logs...</span>
            </div>
          ) : logs.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">No email delivery logs found.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border text-xs">
              <table className="w-full text-left">
                <thead className="bg-muted text-muted-foreground border-b font-medium">
                  <tr>
                    <th className="p-3">Sent Time</th>
                    <th className="p-3">Recipient</th>
                    <th className="p-3">Subject</th>
                    <th className="p-3">Kind</th>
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
                      <td className="p-3 font-medium text-foreground max-w-xs truncate">{log.subject}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-[10px] uppercase font-mono">
                          {log.kind}
                        </Badge>
                      </td>
                      <td className="p-3 font-mono text-muted-foreground text-[11px]">{log.week_start}</td>
                      <td className="p-3">
                        {log.status === "sent" ? (
                          <Badge variant="secondary" className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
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
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || loading}
                  className="gap-1 text-xs"
                >
                  <ChevronLeft className="size-3.5" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || loading}
                  className="gap-1 text-xs"
                >
                  <span>Next</span>
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
