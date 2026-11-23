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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Users,
  ShieldAlert,
  Loader2,
  RefreshCw,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
  Shield,
} from "lucide-react";
import { toast } from "sonner";

type AdminUser = {
  id: string;
  email: string;
  fullName: string;
  city: string | null;
  role: "admin" | "member";
  isActive: boolean;
  createdAt: string;
  bannedUntil: string | null;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const perPage = 20;

  // Deactivate / Reactivate modal state
  const [targetUser, setTargetUser] = useState<AdminUser | null>(null);
  const [actionType, setActionType] = useState<"deactivate" | "reactivate">("deactivate");
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadUsers() {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/admin/users?page=${page}&perPage=${perPage}`);
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error?.message || "Failed to load users");
        }
        const data = await res.json();
        if (active) {
          setUsers(data.users ?? []);
          setTotal(data.total ?? 0);
        }
      } catch (err) {
        if (active) toast.error(err instanceof Error ? err.message : "Error loading users");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUsers();

    return () => {
      active = false;
    };
  }, [page, refreshKey]);

  function handleActionClick(user: AdminUser, type: "deactivate" | "reactivate") {
    setTargetUser(user);
    setActionType(type);
  }

  async function confirmToggleStatus() {
    if (!targetUser) return;
    setUpdating(true);
    const newActiveState = actionType === "reactivate";

    try {
      const res = await fetch(`/api/v1/admin/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: newActiveState }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to update account status");
      }

      toast.success(
        newActiveState
          ? `Account for ${targetUser.email} has been reactivated.`
          : `Account for ${targetUser.email} has been deactivated.`
      );
      setTargetUser(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error updating account");
    } finally {
      setUpdating(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage member accounts, review roles, and deactivate or reactivate access (FR-26).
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
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="size-5 text-primary" />
                <span>All Accounts ({total})</span>
              </CardTitle>
              <CardDescription>
                Deactivated users are blocked from logging in, denied API access, and skipped in cron jobs.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading && users.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="size-5 animate-spin" />
              <span>Loading users...</span>
            </div>
          ) : users.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">No registered users found.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border text-xs">
              <table className="w-full text-left">
                <thead className="bg-muted text-muted-foreground border-b font-medium">
                  <tr>
                    <th className="p-3">User</th>
                    <th className="p-3">City</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Registered</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3">
                        <div className="font-semibold text-foreground">{u.fullName || "—"}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">{u.email}</div>
                      </td>
                      <td className="p-3 text-muted-foreground">{u.city || "—"}</td>
                      <td className="p-3">
                        {u.role === "admin" ? (
                          <Badge variant="secondary" className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
                            <Shield className="size-3" />
                            <span>Admin</span>
                          </Badge>
                        ) : (
                          <Badge variant="outline">Member</Badge>
                        )}
                      </td>
                      <td className="p-3">
                        {u.isActive ? (
                          <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            Deactivated
                          </Badge>
                        )}
                      </td>
                      <td className="p-3 text-muted-foreground font-mono text-[11px]">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3 text-right">
                        {u.role === "admin" ? (
                          <span className="text-[11px] text-muted-foreground italic">Protected</span>
                        ) : u.isActive ? (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => handleActionClick(u, "deactivate")}
                            className="gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                          >
                            <UserX className="size-3.5" />
                            <span>Deactivate</span>
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => handleActionClick(u, "reactivate")}
                            className="gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 border-emerald-500/30"
                          >
                            <UserCheck className="size-3.5" />
                            <span>Reactivate</span>
                          </Button>
                        )}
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

      {/* Confirmation Dialog */}
      <Dialog open={targetUser !== null} onOpenChange={(open) => !open && setTargetUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-amber-500" />
              <span>
                {actionType === "deactivate" ? "Deactivate User Account" : "Reactivate User Account"}
              </span>
            </DialogTitle>
            <DialogDescription>
              {actionType === "deactivate"
                ? `Are you sure you want to deactivate ${targetUser?.email}? The user will be banned from signing in, all session tokens will be revoked, and their weekly email schedule will be paused.`
                : `Are you sure you want to reactivate ${targetUser?.email}? The user will be allowed to log in and access their data again.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setTargetUser(null)}
              disabled={updating}
            >
              Cancel
            </Button>
            <Button
              variant={actionType === "deactivate" ? "destructive" : "default"}
              onClick={confirmToggleStatus}
              disabled={updating}
              className="gap-2"
            >
              {updating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <span>
                  {actionType === "deactivate" ? "Confirm Deactivation" : "Confirm Reactivation"}
                </span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
