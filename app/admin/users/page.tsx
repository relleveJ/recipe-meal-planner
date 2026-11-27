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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Users,
  ShieldAlert,
  Loader2,
  RefreshCw,
  UserCheck,
  UserX,
  Shield,
  UserCog,
  Search,
  X,
  Heart,
  CalendarDays,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { PaginationControls } from "@/components/pagination-controls";

type AdminUser = {
  id: string;
  email: string;
  fullName: string;
  city: string | null;
  role: "admin" | "member";
  isActive: boolean;
  createdAt: string;
  bannedUntil: string | null;
  activity: {
    favorites: number;
    mealPlans: number;
    emailsSent: number;
  };
};

type UserActionType = "deactivate" | "reactivate" | "promote" | "demote";

const USERS_PER_PAGE = 10;

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalAccounts, setTotalAccounts] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  // Search & Categorization filters
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "member" | "admin">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "deactivated">("all");

  // Confirmation modal state
  const [targetUser, setTargetUser] = useState<AdminUser | null>(null);
  const [actionType, setActionType] = useState<UserActionType>("deactivate");
  const [updating, setUpdating] = useState(false);

  // Bulk selection state (non-admin member accounts only)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<"deactivate" | "reactivate" | null>(null);
  const [bulkUpdating, setBulkUpdating] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    async function loadUsers() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          perPage: String(USERS_PER_PAGE),
        });
        if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
        if (roleFilter !== "all") params.set("role", roleFilter);
        if (statusFilter !== "all") params.set("status", statusFilter);

        const res = await fetch(`/api/v1/admin/users?${params.toString()}`);
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error?.message || "Failed to load users");
        }
        const data = await res.json();
        if (active) {
          setUsers(data.users ?? []);
          setCurrentAdminId(data.currentAdminId ?? null);
          setTotal(data.total ?? 0);
          setTotalAccounts(data.totalAccounts ?? data.total ?? 0);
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
  }, [page, debouncedQuery, roleFilter, statusFilter, refreshKey]);

  function handleActionClick(user: AdminUser, type: UserActionType) {
    setTargetUser(user);
    setActionType(type);
  }

  async function confirmUserAction() {
    if (!targetUser) return;
    setUpdating(true);

    const payload: { active?: boolean; role?: "member" | "admin" } = {};
    if (actionType === "deactivate") payload.active = false;
    else if (actionType === "reactivate") payload.active = true;
    else if (actionType === "promote") payload.role = "admin";
    else if (actionType === "demote") payload.role = "member";

    try {
      const res = await fetch(`/api/v1/admin/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to update user");
      }

      if (actionType === "reactivate") {
        toast.success(`Account for ${targetUser.email} has been reactivated.`);
      } else if (actionType === "deactivate") {
        toast.success(`Account for ${targetUser.email} has been deactivated.`);
      } else if (actionType === "promote") {
        toast.success(`${targetUser.email} is now an Admin.`);
      } else {
        toast.success(`${targetUser.email} has been set to Member.`);
      }

      setTargetUser(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error updating account");
    } finally {
      setUpdating(false);
    }
  }

  const hasFilters =
    searchInput.trim() !== "" || roleFilter !== "all" || statusFilter !== "all";

  function resetFilters() {
    setSearchInput("");
    setDebouncedQuery("");
    setRoleFilter("all");
    setStatusFilter("all");
    setPage(1);
    setSelectedIds(new Set());
  }

  const selectableUsers = users.filter(
    (u) => u.id !== currentAdminId && u.role !== "admin"
  );
  const selectedMembers = selectableUsers.filter((u) => selectedIds.has(u.id));
  const allSelectableChecked =
    selectableUsers.length > 0 &&
    selectableUsers.every((u) => selectedIds.has(u.id));

  function toggleSelectAllMembers() {
    if (allSelectableChecked) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(selectableUsers.map((u) => u.id)));
  }

  function toggleSelectMember(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function confirmBulkStatusChange() {
    if (!bulkAction || selectedMembers.length === 0) return;
    setBulkUpdating(true);
    const makeActive = bulkAction === "reactivate";
    let succeeded = 0;
    let failed = 0;

    for (const member of selectedMembers) {
      try {
        const res = await fetch(`/api/v1/admin/users/${member.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: makeActive }),
        });
        if (res.ok) {
          succeeded++;
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }

    setBulkUpdating(false);
    setBulkAction(null);
    setSelectedIds(new Set());
    setRefreshKey((k) => k + 1);

    if (succeeded > 0) {
      toast.success(
        `${makeActive ? "Reactivated" : "Deactivated"} ${succeeded} member account${succeeded === 1 ? "" : "s"}.`
      );
    }
    if (failed > 0) {
      toast.error(
        `Failed to update ${failed} account${failed === 1 ? "" : "s"}.`
      );
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 py-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Users &amp; Access</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor member activity, assign Member or Admin roles, and activate or deactivate accounts.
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="size-5 text-primary" />
                <span>
                  Accounts ({total}
                  {hasFilters && totalAccounts > total ? ` of ${totalAccounts}` : ""})
                </span>
              </CardTitle>
              <CardDescription>
                Deactivated users are blocked from signing in, denied API access, and skipped in weekly emails.
              </CardDescription>
            </div>
          </div>

          {/* Search & Categorization Bar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center pt-1">
            <div className="relative flex-1">
              <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                type="text"
                placeholder="Search by name, email, or city..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="h-8 pl-8 pr-7 text-xs"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear user search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={roleFilter}
                onValueChange={(val) => {
                  if (val) {
                    setRoleFilter(val as "all" | "member" | "admin");
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="member">Members</SelectItem>
                  <SelectItem value="admin">Admins</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  if (val) {
                    setStatusFilter(val as "all" | "active" | "deactivated");
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="w-36 h-8 text-xs">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active Only</SelectItem>
                  <SelectItem value="deactivated">Deactivated Only</SelectItem>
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
          {loading && users.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="size-5 animate-spin text-primary" />
              <span>Loading users...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground space-y-2">
              <p>No user accounts match the current search or filters.</p>
              {hasFilters && (
                <Button variant="outline" size="xs" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <>
              {selectableUsers.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Checkbox
                      checked={allSelectableChecked}
                      onCheckedChange={toggleSelectAllMembers}
                      aria-label="Select all member accounts on this page"
                    />
                    <span className="font-medium text-foreground">
                      {allSelectableChecked
                        ? `All ${selectableUsers.length} members selected`
                        : `Select All Members (${selectableUsers.length})`}
                    </span>
                    {selectedMembers.length > 0 && (
                      <span className="text-muted-foreground">
                        · {selectedMembers.length} selected
                      </span>
                    )}
                  </div>
                  {selectedMembers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setBulkAction("deactivate")}
                        className="gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                      >
                        <UserX className="size-3.5" />
                        Deactivate ({selectedMembers.length})
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setBulkAction("reactivate")}
                        className="gap-1 text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 border-emerald-500/30"
                      >
                        <UserCheck className="size-3.5" />
                        Reactivate ({selectedMembers.length})
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="overflow-x-auto rounded-md border text-xs">
                <table className="w-full text-left">
                  <thead className="bg-muted text-muted-foreground border-b font-medium">
                    <tr>
                      <th className="w-10 p-3">
                        <Checkbox
                          checked={allSelectableChecked}
                          disabled={selectableUsers.length === 0}
                          onCheckedChange={toggleSelectAllMembers}
                          aria-label="Select all member accounts"
                        />
                      </th>
                      <th className="p-3">User</th>
                      <th className="p-3">City</th>
                      <th className="p-3">Activity</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Registered</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {users.map((u) => {
                      const isSelf = currentAdminId === u.id;
                      const isSelectable = !isSelf && u.role !== "admin";
                      const isChecked = isSelectable && selectedIds.has(u.id);
                      return (
                        <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                          <td className="p-3 align-middle">
                            <Checkbox
                              checked={isChecked}
                              disabled={!isSelectable}
                              onCheckedChange={() => toggleSelectMember(u.id)}
                              aria-label={
                                isSelectable
                                  ? `Select ${u.email}`
                                  : `Cannot bulk select ${u.email}`
                              }
                            />
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{u.fullName || "—"}</span>
                              {isSelf && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                                  You
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground font-mono">
                              {u.email}
                            </div>
                          </td>
                          <td className="p-3 text-muted-foreground">{u.city || "—"}</td>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span
                                className="inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 text-foreground"
                                title="Saved favorite recipes"
                              >
                                <Heart className="size-3 text-rose-500" />
                                <span>{u.activity.favorites}</span>
                              </span>
                              <span
                                className="inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 text-foreground"
                                title="Meal plans created"
                              >
                                <CalendarDays className="size-3 text-emerald-500" />
                                <span>{u.activity.mealPlans}</span>
                              </span>
                              <span
                                className="inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 text-foreground"
                                title="Emails delivered"
                              >
                                <Mail className="size-3 text-indigo-500" />
                                <span>{u.activity.emailsSent}</span>
                              </span>
                            </div>
                          </td>
                          <td className="p-3">
                            {u.role === "admin" ? (
                              <Badge
                                variant="secondary"
                                className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                              >
                                <Shield className="size-3" />
                                <span>Admin</span>
                              </Badge>
                            ) : (
                              <Badge variant="outline">Member</Badge>
                            )}
                          </td>
                          <td className="p-3">
                            {u.isActive ? (
                              <Badge
                                variant="secondary"
                                className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                              >
                                Active
                              </Badge>
                            ) : (
                              <Badge variant="destructive">Deactivated</Badge>
                            )}
                          </td>
                          <td className="p-3 text-muted-foreground font-mono text-[11px] whitespace-nowrap">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>
                          <td className="p-3 text-right">
                            {isSelf ? (
                              <span className="text-[11px] text-muted-foreground italic">
                                Current Admin
                              </span>
                            ) : (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {u.role === "admin" ? (
                                  <Button
                                    variant="outline"
                                    size="xs"
                                    onClick={() => handleActionClick(u, "demote")}
                                    className="gap-1 text-xs"
                                  >
                                    <UserCog className="size-3.5" />
                                    <span>Set Member</span>
                                  </Button>
                                ) : (
                                  <>
                                    <Button
                                      variant="outline"
                                      size="xs"
                                      onClick={() => handleActionClick(u, "promote")}
                                      className="gap-1 text-xs text-amber-700 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                                    >
                                      <Shield className="size-3.5" />
                                      <span>Make Admin</span>
                                    </Button>
                                    {u.isActive ? (
                                      <Button
                                        variant="outline"
                                        size="xs"
                                        onClick={() => handleActionClick(u, "deactivate")}
                                        className="gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                                      >
                                        <UserX className="size-3.5" />
                                        <span>Deactivate</span>
                                      </Button>
                                    ) : (
                                      <Button
                                        variant="outline"
                                        size="xs"
                                        onClick={() => handleActionClick(u, "reactivate")}
                                        className="gap-1 text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 border-emerald-500/30"
                                      >
                                        <UserCheck className="size-3.5" />
                                        <span>Reactivate</span>
                                      </Button>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <PaginationControls
                currentPage={page}
                totalItems={total}
                pageSize={USERS_PER_PAGE}
                itemLabel="accounts"
                onPageChange={setPage}
              />
            </>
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
                {actionType === "deactivate" && "Deactivate User Account"}
                {actionType === "reactivate" && "Reactivate User Account"}
                {actionType === "promote" && "Assign Admin Role"}
                {actionType === "demote" && "Assign Member Role"}
              </span>
            </DialogTitle>
            <DialogDescription>
              {actionType === "deactivate" &&
                `Are you sure you want to deactivate ${targetUser?.email}? The user will be banned from signing in, all session tokens will be revoked, and their weekly email schedule will be paused.`}
              {actionType === "reactivate" &&
                `Are you sure you want to reactivate ${targetUser?.email}? The user will be allowed to log in and access their data again.`}
              {actionType === "promote" &&
                `Grant administrator access to ${targetUser?.email}? They will be able to manage user accounts, view email logs, and view usage reports.`}
              {actionType === "demote" &&
                `Change ${targetUser?.email} from Admin back to Member? They will lose access to administrator tools.`}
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
              onClick={confirmUserAction}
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
                  {actionType === "deactivate" && "Confirm Deactivation"}
                  {actionType === "reactivate" && "Confirm Reactivation"}
                  {actionType === "promote" && "Confirm Admin Role"}
                  {actionType === "demote" && "Confirm Member Role"}
                </span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Status Warning Confirmation Dialog */}
      <Dialog
        open={bulkAction !== null}
        onOpenChange={(open) => {
          if (!open && !bulkUpdating) setBulkAction(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {bulkAction === "deactivate" ? (
                <>
                  <UserX className="size-5 text-destructive" />
                  Deactivate {selectedMembers.length} member account
                  {selectedMembers.length === 1 ? "" : "s"}?
                </>
              ) : (
                <>
                  <UserCheck className="size-5 text-emerald-600" />
                  Reactivate {selectedMembers.length} member account
                  {selectedMembers.length === 1 ? "" : "s"}?
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {bulkAction === "deactivate"
                ? "Warning: Selected members will immediately lose sign-in access, API access, and weekly email delivery until reactivated."
                : "Selected members will regain full access to sign in, manage meal plans, and receive scheduled emails."}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-36 overflow-y-auto rounded-md border bg-muted/30 px-3 py-2 text-xs space-y-1">
            {selectedMembers.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{m.email}</span>
                <span className="shrink-0 text-muted-foreground">
                  {m.isActive ? "Active" : "Deactivated"}
                </span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBulkAction(null)}
              disabled={bulkUpdating}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={bulkAction === "deactivate" ? "destructive" : "default"}
              onClick={confirmBulkStatusChange}
              disabled={bulkUpdating}
            >
              {bulkUpdating
                ? "Updating..."
                : bulkAction === "deactivate"
                  ? `Deactivate ${selectedMembers.length}`
                  : `Reactivate ${selectedMembers.length}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
