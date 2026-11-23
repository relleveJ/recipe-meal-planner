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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  User,
  MapPin,
  Flame,
  Lock,
  Trash2,
  AlertTriangle,
  Loader2,
  Save,
  CheckCircle,
} from "lucide-react";

export default function ProfilePage() {
  const router = useRouter();

  // Profile fields state
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("");
  const [calorieGoal, setCalorieGoal] = useState<string>("");
  const [initialLoading, setInitialLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);

  // Password fields state
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Delete account dialog state
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpenOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Fetch current profile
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
        }
      } catch {
        toast.error("Could not load your profile details");
      } finally {
        setInitialLoading(false);
      }
    }

    fetchProfile();
  }, [router]);

  // Handle Profile Update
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

  // Handle Password Change
  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setPasswordSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new Error(error.message);
      }

      toast.success("Password changed successfully");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to change password";
      toast.error(message);
    } finally {
      setPasswordSaving(false);
    }
  }

  // Handle Account Deletion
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
      setDeleteDialogOpenOpen(false);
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
          Manage your personal details, dietary goals, and account security.
        </p>
      </div>

      {/* Profile Details Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="size-5 text-primary" />
            <span>Profile Details</span>
          </CardTitle>
          <CardDescription>
            Update your display name, location for weather suggestions, and calorie targets.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleProfileSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email Address</Label>
              <Input
                id="profile-email"
                type="email"
                value={email}
                disabled
                className="bg-muted text-muted-foreground cursor-not-allowed"
              />
              <p className="text-xs text-muted-foreground">
                Email address is managed through your initial registration.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-name">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="profile-name"
                type="text"
                required
                maxLength={100}
                placeholder="e.g. Maria Santos"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-city" className="flex items-center gap-1.5">
                <MapPin className="size-3.5 text-muted-foreground" />
                <span>City (for weather suggestions)</span>
              </Label>
              <Input
                id="profile-city"
                type="text"
                maxLength={100}
                placeholder="e.g. Manila, Quezon City, Cebu"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Used to suggest meals based on current local weather (FR-13).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-calorie-goal" className="flex items-center gap-1.5">
                <Flame className="size-3.5 text-muted-foreground" />
                <span>Daily Calorie Goal (kcal)</span>
              </Label>
              <Input
                id="profile-calorie-goal"
                type="number"
                min={500}
                max={10000}
                placeholder="e.g. 2000"
                value={calorieGoal}
                onChange={(e) => setCalorieGoal(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Used to track under/near/over status in your weekly meal planner (500 – 10,000 kcal).
              </p>
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-2 border-t pt-4">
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

      {/* Change Password Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="size-5 text-primary" />
            <span>Change Password</span>
          </CardTitle>
          <CardDescription>
            Set a new secure password (minimum 8 characters).
          </CardDescription>
        </CardHeader>
        <form onSubmit={handlePasswordSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                required
                minLength={8}
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-2 border-t pt-4">
            <Button
              type="submit"
              variant="outline"
              disabled={passwordSaving || !newPassword || !confirmPassword}
              className="gap-2"
            >
              {passwordSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Updating password...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="size-4" />
                  <span>Update Password</span>
                </>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* Delete Account Card (Danger Zone) */}
      <Card className="border-destructive/30 bg-destructive/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="size-5" />
            <span>Delete Account</span>
          </CardTitle>
          <CardDescription>
            Permanently delete your account, saved meal plans, favorites, pantry items, and all personal data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            In compliance with Republic Act 10173 (Data Privacy Act of 2012), this action permanently removes all your associated records from our database. This action cannot be undone.
          </p>
        </CardContent>
        <CardFooter className="border-t border-destructive/20 pt-4">
          <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpenOpen}>
            <DialogTrigger render={<Button variant="destructive" className="gap-2" />}>
              <Trash2 className="size-4" />
              <span>Delete My Account</span>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-destructive flex items-center gap-2">
                  <AlertTriangle className="size-5" />
                  <span>Confirm Account Deletion</span>
                </DialogTitle>
                <DialogDescription className="space-y-2 pt-2">
                  <p>
                    Are you absolutely sure? This will permanently delete your account and remove all your data from our servers.
                  </p>
                  <p className="font-semibold text-foreground">
                    To confirm, please type <span className="text-destructive font-mono">DELETE</span> below:
                  </p>
                </DialogDescription>
              </DialogHeader>
              <div className="py-2">
                <Label htmlFor="delete-confirm-input" className="sr-only">
                  Type DELETE to confirm
                </Label>
                <Input
                  id="delete-confirm-input"
                  placeholder="DELETE"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  className="font-mono"
                  autoFocus
                />
              </div>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  variant="outline"
                  onClick={() => {
                    setDeleteDialogOpenOpen(false);
                    setDeleteConfirmation("");
                  }}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  disabled={deleteConfirmation !== "DELETE" || deleting}
                  onClick={handleDeleteAccount}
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
