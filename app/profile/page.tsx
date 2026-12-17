"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import {
  User,
  MapPin,
  Flame,
  Lock,
  Trash2,
  AlertTriangle,
  Loader2,
  Save,
  Salad,
  ShieldAlert,
  Mail,
  KeyRound,
  RefreshCw,
  History,
  CheckCircle2,
  XCircle,
  Palette,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
const ALLOWED_ALLERGENS = [
  "peanut",
  "tree nut",
  "milk",
  "egg",
  "wheat/gluten",
  "soy",
  "fish",
  "shellfish",
  "sesame",
] as const;

const ALLERGEN_LABELS: Record<string, string> = {
  peanut: "Peanuts",
  "tree nut": "Tree Nuts",
  milk: "Milk / Dairy",
  egg: "Eggs",
  "wheat/gluten": "Wheat / Gluten",
  soy: "Soy",
  fish: "Fish",
  shellfish: "Shellfish",
  sesame: "Sesame",
};

export default function ProfilePage() {
  const router = useRouter();

  // Profile fields state (FR-05)
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("");
  const [calorieGoal, setCalorieGoal] = useState<string>("");
  const [dietaryPreference, setDietaryPreference] = useState<string>("none");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [weeklyEmail, setWeeklyEmail] = useState<boolean>(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);

  // Password fields state (FR-04)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Delete account dialog state (FR-06)
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Email logs state (FR-24)
  type EmailLogItem = {
    id: string;
    recipient: string;
    subject: string;
    kind: "plan" | "weekly";
    week_start: string;
    status: "sent" | "failed";
    error: string | null;
    created_at: string;
  };
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  async function loadEmailLogs() {
    setLogsLoading(true);
    try {
      const res = await fetch("/api/v1/emails/logs");
      if (res.ok) {
        const data = await res.json();
        setEmailLogs(data.logs ?? []);
      }
    } catch {
      // Non-fatal
    } finally {
      setLogsLoading(false);
    }
  }

  async function handleResendEmail(log: EmailLogItem) {
    setResendingId(log.id);
    try {
      const res = await fetch("/api/v1/emails/send-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week: log.week_start }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to resend email");
      }
      toast.success("Meal plan email resent successfully!");
      loadEmailLogs();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to resend email";
      toast.error(msg);
      loadEmailLogs();
    } finally {
      setResendingId(null);
    }
  }

  // Fetch current profile and email logs
  useEffect(() => {
    async function fetchProfile() {
      try {
        const res = await fetch("/api/v1/profile");
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) {
          throw new Error("Failed to load profile");
        }
        const data = await res.json();
        setEmail(data.email ?? "");
        if (data.profile) {
          setFullName(data.profile.full_name ?? "");
          setCity(data.profile.city ?? "");
          setCalorieGoal(
            data.profile.daily_calorie_goal ? String(data.profile.daily_calorie_goal) : ""
          );
          setDietaryPreference(data.profile.dietary_preference ?? "none");
          setAllergens(Array.isArray(data.profile.allergens) ? data.profile.allergens : []);
          setWeeklyEmail(Boolean(data.profile.weekly_email));
        }
      } catch {
        toast.error("Could not load your profile details");
      } finally {
        setInitialLoading(false);
      }
    }

    fetchProfile();

    fetch("/api/v1/emails/logs")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.logs) setEmailLogs(data.logs);
      })
      .catch(() => {});
  }, [router]);

  function toggleAllergen(allergen: string) {
    setAllergens((prev) =>
      prev.includes(allergen) ? prev.filter((a) => a !== allergen) : [...prev, allergen]
    );
  }

  // Handle Profile Update (FR-05)
  async function handleProfileSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error("Full name is required");
      return;
    }

    let parsedGoal: number | null = null;
    if (calorieGoal.trim() !== "") {
      const num = parseInt(calorieGoal, 10);
      if (isNaN(num) || num < 500 || num > 10000) {
        toast.error("Daily calorie goal must be between 500 and 10,000 kcal");
        return;
      }
      parsedGoal = num;
    }

    setProfileSaving(true);
    try {
      const res = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          city: city.trim() ? city.trim() : null,
          daily_calorie_goal: parsedGoal,
          dietary_preference: dietaryPreference,
          allergens,
          weekly_email: weeklyEmail,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to update profile");
      }

      toast.success("Profile saved successfully");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update profile";
      toast.error(message);
    } finally {
      setProfileSaving(false);
    }
  }

  // Handle Password Change (FR-04)
  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Current password is required");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (newPassword === currentPassword) {
      toast.error("New password must be different from current password");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setPasswordSaving(true);
    try {
      const supabase = createClient();

      // Verify current password first
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });

      if (signInErr) {
        toast.error("Current password is incorrect.");
        setPasswordSaving(false);
        return;
      }

      // Update to new password
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new Error(error.message);
      }

      toast.success("Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to change password";
      toast.error(message);
    } finally {
      setPasswordSaving(false);
    }
  }

  // Handle Account Deletion (FR-06)
  async function handleDeleteAccount() {
    if (deleteConfirmation.trim() !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch("/api/v1/profile", {
        method: "DELETE",
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.message || "Failed to delete account");
      }

      const supabase = createClient();
      await supabase.auth.signOut();
      toast.success("Your account and data have been permanently deleted");
      setDeleteDialogOpen(false);
      router.push("/");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete account";
      toast.error(message);
      setDeleting(false);
    }
  }

  if (initialLoading) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center p-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          <span>Loading profile...</span>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-4 py-8 sm:p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Account Profile</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your personal details, dietary goals, allergens, and security settings.
        </p>
      </div>

      {/* Profile Details Card (FR-05) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <User className="size-5 text-primary" />
            <span>Profile Information</span>
          </CardTitle>
          <CardDescription>
            Update your public profile details and daily calorie goals.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleProfileSubmit} className="flex flex-col gap-4">
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email address</Label>
              <Input
                id="profile-email"
                type="email"
                value={email}
                disabled
                className="bg-muted text-muted-foreground cursor-not-allowed"
              />
              <p className="text-xs text-muted-foreground">Email address cannot be changed.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-name">
                Full name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="profile-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Juan dela Cruz"
                required
                maxLength={100}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-city" className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-muted-foreground" />
                  <span>City</span>
                </Label>
                <Input
                  id="profile-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Manila"
                  maxLength={100}
                />
                <p className="text-xs text-muted-foreground">Used for weather meal recommendations.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-calorie-goal" className="flex items-center gap-1.5">
                  <Flame className="size-3.5 text-orange-500" />
                  <span>Daily calorie goal</span>
                </Label>
                <Input
                  id="profile-calorie-goal"
                  type="number"
                  min={500}
                  max={10000}
                  value={calorieGoal}
                  onChange={(e) => setCalorieGoal(e.target.value)}
                  placeholder="e.g. 2000"
                />
                <p className="text-xs text-muted-foreground">Target kcal per day (500 - 10,000).</p>
              </div>
            </div>

            {/* Dietary Preference (FR-05, FR-11) */}
            <div className="space-y-1.5 pt-2 border-t">
              <Label htmlFor="dietary-preference" className="flex items-center gap-1.5">
                <Salad className="size-3.5 text-green-600" />
                <span>Dietary Preference</span>
              </Label>
              <Select
                value={dietaryPreference}
                onValueChange={(val) => {
                  if (val) setDietaryPreference(val);
                }}
              >
                <SelectTrigger id="dietary-preference" className="w-full">
                  <SelectValue placeholder="Select dietary preference" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (No restrictions)</SelectItem>
                  <SelectItem value="vegetarian">Vegetarian (No meat or fish)</SelectItem>
                  <SelectItem value="vegan">Vegan (Strictly plant-based)</SelectItem>
                  <SelectItem value="pescatarian">Pescatarian (Fish allowed, no meat)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Used to filter recipes in recipe discovery.</p>
            </div>

            {/* Allergens (FR-05, FR-11) */}
            <div className="space-y-2 pt-2 border-t">
              <Label className="flex items-center gap-1.5">
                <ShieldAlert className="size-3.5 text-amber-500" />
                <span>Allergens & Intolerances</span>
              </Label>
              <p className="text-xs text-muted-foreground">
                We will highlight recipes that contain any of these ingredients.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 pt-1">
                {ALLOWED_ALLERGENS.map((allergen) => (
                  <label
                    key={allergen}
                    className="flex items-center gap-2 rounded-md border p-2 text-xs hover:bg-muted/50 cursor-pointer"
                  >
                    <Checkbox
                      checked={allergens.includes(allergen)}
                      onCheckedChange={() => toggleAllergen(allergen)}
                    />
                    <span>{ALLERGEN_LABELS[allergen] ?? allergen}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Weekly Email Toggle (FR-05, FR-22) */}
            <div className="space-y-2 pt-2 border-t">
              <Label className="flex items-center gap-1.5">
                <Mail className="size-3.5 text-blue-500" />
                <span>Weekly Plan Email Notifications</span>
              </Label>
              <label className="flex items-start gap-2.5 rounded-md border p-3 text-xs hover:bg-muted/30 cursor-pointer">
                <Checkbox
                  checked={weeklyEmail}
                  onCheckedChange={(checked) => setWeeklyEmail(Boolean(checked))}
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="font-medium text-foreground">
                    Automatically email my meal plan every Sunday morning
                  </span>
                  <p className="text-muted-foreground text-[11px]">
                    Sends next week&apos;s scheduled meals and aggregated grocery checklist at 8:00 AM
                    Philippine Time.
                  </p>
                </div>
              </label>
            </div>
          </CardContent>
          <CardFooter className="flex justify-end border-t pt-4">
            <Button type="submit" disabled={profileSaving} className="gap-2">
              {profileSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  <span>Save Profile</span>
                </>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* Appearance Card (Light / Dark / System) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                <Palette className="size-5 text-primary" />
                <span>Appearance</span>
              </CardTitle>
              <CardDescription>
                Choose Light Mode, Dark Mode, or follow your device&apos;s System Default.
              </CardDescription>
            </div>
            <ThemeToggle variant="segmented" />
          </div>
        </CardHeader>
      </Card>

      {/* Change Password Card (FR-04) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <Lock className="size-5 text-primary" />
            <span>Change Password</span>
          </CardTitle>
          <CardDescription>
            Update your account password. Requires your current password for security verification.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4">
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={8}
                autoComplete="new-password"
              />
              <p className="text-xs text-muted-foreground">Must be at least 8 characters.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>
          </CardContent>
          <CardFooter className="flex justify-end border-t pt-4">
            <Button type="submit" disabled={passwordSaving} className="gap-2">
              {passwordSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <KeyRound className="size-4" />
                  <span>Update Password</span>
                </>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* Email History Card (FR-24) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                <History className="size-5 text-primary" />
                <span>Email History</span>
              </CardTitle>
              <CardDescription>
                Review meal plans and grocery lists sent to your email. If an email fails, you can resend it manually.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadEmailLogs}
              disabled={logsLoading}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`size-3.5 ${logsLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {emailLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
              No emails sent yet. You can use &quot;Email me this plan&quot; on the Meal Planner page or enable weekly emails.
            </div>
          ) : (
            <div className="divide-y rounded-md border text-xs">
              {emailLogs.map((log) => {
                const dateStr = new Date(log.created_at).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 hover:bg-muted/30 transition-colors"
                  >
                    <div className="space-y-1 min-w-[200px] flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground text-sm">{log.subject}</span>
                        <Badge variant="outline" className="text-[10px] uppercase font-mono">
                          {log.kind}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-2">
                        <span>To: {log.recipient}</span>
                        <span>•</span>
                        <span>Week of: {log.week_start}</span>
                        <span>•</span>
                        <span>{dateStr}</span>
                      </div>
                      {log.error && (
                        <p className="text-[11px] text-destructive truncate max-w-md">
                          Error: {log.error}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {log.status === "sent" ? (
                        <Badge
                          variant="secondary"
                          className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                        >
                          <CheckCircle2 className="size-3" />
                          <span>Sent</span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="destructive"
                          className="gap-1"
                        >
                          <XCircle className="size-3" />
                          <span>Failed</span>
                        </Badge>
                      )}

                      {log.status === "failed" && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => handleResendEmail(log)}
                          disabled={resendingId === log.id}
                          className="gap-1 text-xs"
                        >
                          {resendingId === log.id ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <RefreshCw className="size-3" />
                          )}
                          <span>Resend</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Account Card (FR-06) */}
      <Card className="border-destructive/40 bg-destructive/5">
        <CardHeader>
          <CardTitle className="text-xl text-destructive flex items-center gap-2">
            <Trash2 className="size-5" />
            <span>Danger Zone: Delete Account</span>
          </CardTitle>
          <CardDescription>
            Permanently delete your account, saved meal plans, favorites, own recipes, and pantry
            items. This action cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Once you delete your account, all personal data, meal plan items, pantry inventory, and
            recipe favorites will be permanently erased immediately.
          </p>
        </CardContent>
        <CardFooter className="flex justify-end border-t border-destructive/20 pt-4">
          <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <DialogTrigger
              render={
                <Button variant="destructive" className="gap-2">
                  <Trash2 className="size-4" />
                  <span>Delete Account</span>
                </Button>
              }
            />
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="size-5" />
                  <span>Delete Account Permanently</span>
                </DialogTitle>
                <DialogDescription>
                  This action is completely irreversible. All your meal plans, custom recipes, favorites,
                  and pantry items will be deleted forever.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <Label htmlFor="delete-confirm">
                  Type <strong className="text-foreground">DELETE</strong> to confirm:
                </Label>
                <Input
                  id="delete-confirm"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder="DELETE"
                  className="font-mono"
                  autoFocus
                />
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleteDialogOpen(false)}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteAccount}
                  disabled={deleting || deleteConfirmation.trim() !== "DELETE"}
                  className="gap-2"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="size-4" />
                      <span>Permanently Delete</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>
    </main>
  );
}
