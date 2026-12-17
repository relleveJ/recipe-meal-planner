"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Menu, X, ShieldCheck, User, LogOut, AlertTriangle, Loader2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/recipes", label: "Recipes" },
  { href: "/planner", label: "Planner" },
  { href: "/my-recipes", label: "My Recipes" },
  { href: "/favorites", label: "Favorites" },
  { href: "/grocery", label: "Grocery" },
  { href: "/pantry", label: "Pantry" },
  { href: "/suggestions", label: "Suggestions" },
  { href: "/profile", label: "Profile" },
] as const;


export function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ id?: string; email?: string } | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function loadUserRole() {
      try {
        const res = await fetch("/api/v1/profile");
        if (res.ok) {
          const body = await res.json();
          setRole(body?.profile?.role ?? "member");
        } else {
          setRole(null);
        }
      } catch {
        setRole(null);
      }
    }

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      if (data.user) {
        loadUserRole();
      } else {
        setRole(null);
      }
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadUserRole();
      } else {
        setRole(null);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function confirmSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setUser(null);
      setRole(null);
      setSignOutDialogOpen(false);
      setMenuOpen(false);
      toast.success("You have been signed out.");
      router.push("/");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to sign out.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-md supports-backdrop-filter:bg-background/80">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2 group shrink-0 py-0.5">
          <Image
            src="/logo-transparent.png"
            alt="Recipe Meal Planner"
            width={460}
            height={316}
            priority
            className="h-9 sm:h-10 w-auto object-contain block dark:hidden transition-transform duration-300 group-hover:scale-105"
          />
          <Image
            src="/logo-dark-transparent.png"
            alt="Recipe Meal Planner"
            width={460}
            height={316}
            priority
            className="h-9 sm:h-10 w-auto object-contain hidden dark:block transition-transform duration-300 group-hover:scale-105"
          />
          <span className="sr-only">Recipe Meal Planner</span>
        </Link>

        {/* Mobile theme & menu toggle */}
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle variant="dropdown" />
          <Button
            variant="ghost"
            size="icon"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </Button>
        </div>

        {/* Desktop nav */}
        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map(({ href, label }) => {
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch={user ? undefined : false}
                className={`relative rounded-md px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-primary/10 text-primary font-semibold shadow-2xs border border-primary/20"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground hover:-translate-y-px"
                }`}
              >
                <span>{label}</span>
                {isActive && (
                  <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 size-1 rounded-full bg-primary animate-in fade-in zoom-in-75 duration-200" />
                )}
              </Link>
            );
          })}

          {role === "admin" && (
            <Link
              href="/admin"
              className={`rounded-md px-2.5 py-1.5 text-xs transition-all flex items-center gap-1 ${
                pathname.startsWith("/admin")
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold border border-amber-500/30"
                  : "text-amber-600/80 hover:bg-amber-500/10 font-medium"
              }`}
            >
              <ShieldCheck className="size-3.5" />
              <span>Admin</span>
            </Link>
          )}

          <div className="ml-2 flex items-center gap-2 border-l pl-3">
            <ThemeToggle variant="dropdown" />
            {!loading &&
              (user ? (
                <div className="flex items-center gap-2">
                  <span className="hidden lg:flex items-center gap-1 text-[11px] text-muted-foreground bg-muted/70 px-2 py-1 rounded-md border max-w-[130px] truncate">
                    <User className="size-3 text-muted-foreground/70 shrink-0" />
                    <span className="truncate">{user.email?.split("@")[0]}</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSignOutDialogOpen(true)}
                    className="text-xs h-8 gap-1.5"
                  >
                    <LogOut className="size-3.5" />
                    <span>Sign out</span>
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Link href="/login">
                    <Button variant="ghost" size="sm" className="text-xs h-8">
                      Sign in
                    </Button>
                  </Link>
                  <Link href="/register">
                    <Button size="sm" className="text-xs h-8 shadow-2xs">
                      Register
                    </Button>
                  </Link>
                </div>
              ))}
          </div>
        </div>
      </nav>

      {/* Mobile nav */}
      {menuOpen && (
        <div className="border-t px-4 pb-4 pt-2 md:hidden bg-background animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map(({ href, label }) => {
              const isActive = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={user ? undefined : false}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-md px-3 py-2 text-sm transition-colors flex items-center justify-between ${
                    isActive
                      ? "bg-primary/10 text-primary font-semibold border border-primary/20"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{label}</span>
                  {isActive && <span className="size-1.5 rounded-full bg-primary" />}
                </Link>
              );
            })}

            {role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMenuOpen(false)}
                className={`rounded-md px-3 py-2 text-sm transition-colors flex items-center gap-2 ${
                  pathname.startsWith("/admin")
                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold"
                    : "text-amber-600 hover:bg-amber-500/10"
                }`}
              >
                <ShieldCheck className="size-4" />
                <span>Admin Dashboard</span>
              </Link>
            )}

            <div className="mt-2 border-t pt-3 flex items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-muted-foreground">Theme</span>
              <ThemeToggle variant="segmented" />
            </div>

            <div className="mt-2 border-t pt-2">
              {!loading &&
                (user ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-xs text-muted-foreground px-1 truncate">
                      Signed in as: <strong className="text-foreground">{user.email}</strong>
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setMenuOpen(false);
                        setSignOutDialogOpen(true);
                      }}
                      className="w-full text-xs gap-1.5"
                    >
                      <LogOut className="size-3.5" />
                      <span>Sign out</span>
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link href="/login" onClick={() => setMenuOpen(false)}>
                      <Button variant="outline" size="sm" className="w-full text-xs">
                        Sign in
                      </Button>
                    </Link>
                    <Link href="/register" onClick={() => setMenuOpen(false)}>
                      <Button size="sm" className="w-full text-xs">
                        Register
                      </Button>
                    </Link>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Sign Out Warning Confirmation Dialog */}
      <Dialog
        open={signOutDialogOpen}
        onOpenChange={(open) => {
          if (!signingOut) setSignOutDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-500 shrink-0" />
              Sign out of your account?
            </DialogTitle>
            <DialogDescription>
              You are about to sign out
              {user?.email ? ` from ${user.email}` : ""}. Any unsaved changes on this page will be
              lost, and you will need to sign in again to access your meal plans and pantry.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSignOutDialogOpen(false)}
              disabled={signingOut}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmSignOut}
              disabled={signingOut}
              className="gap-1.5"
            >
              {signingOut ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Signing out...</span>
                </>
              ) : (
                <>
                  <LogOut className="size-4" />
                  <span>Yes, Sign Out</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
