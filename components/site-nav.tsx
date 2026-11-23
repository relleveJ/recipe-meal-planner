"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/recipes", label: "Recipes" },
  { href: "/my-recipes", label: "My Recipes" },
  { href: "/planner", label: "Planner" },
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

  useEffect(() => {
    const supabase = createClient();

    async function loadUserRole(userId: string) {
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .maybeSingle();
        setRole(profile?.role ?? null);
      } catch {
        setRole(null);
      }
    }

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      if (data.user) {
        loadUserRole(data.user.id);
      } else {
        setRole(null);
      }
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadUserRole(session.user.id);
      } else {
        setRole(null);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setRole(null);
    router.push("/");
  }

  return (
    <header className="border-b bg-background">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2">
        <Link href="/" className="text-lg font-bold">
          Meal Planner
        </Link>

        {/* Mobile menu toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </Button>

        {/* Desktop nav */}
        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`rounded-md px-2 py-1 text-sm transition-colors hover:bg-muted ${
                pathname.startsWith(href) ? "font-semibold text-foreground" : "text-muted-foreground"
              }`}
            >
              {label}
            </Link>
          ))}

          {role === "admin" && (
            <Link
              href="/admin"
              className={`rounded-md px-2 py-1 text-sm transition-colors hover:bg-muted ${
                pathname.startsWith("/admin") ? "font-semibold text-primary" : "text-primary/80 font-medium"
              }`}
            >
              Admin
            </Link>
          )}

          {!loading &&
            (user ? (
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                Sign out
              </Button>
            ) : (
              <Link href="/login">
                <Button variant="outline" size="sm">
                  Sign in
                </Button>
              </Link>
            ))}
        </div>
      </nav>

      {/* Mobile nav */}
      {menuOpen && (
        <div className="border-t px-4 pb-3 pt-2 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
                className={`rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted ${
                  pathname.startsWith(href) ? "font-semibold text-foreground" : "text-muted-foreground"
                }`}
              >
                {label}
              </Link>
            ))}
            {role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMenuOpen(false)}
                className={`rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted ${
                  pathname.startsWith("/admin") ? "font-semibold text-primary" : "text-primary/80 font-medium"
                }`}
              >
                Admin
              </Link>
            )}
            {!loading &&
              (user ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="justify-start"
                  onClick={() => {
                    setMenuOpen(false);
                    handleSignOut();
                  }}
                >
                  Sign out
                </Button>
              ) : (
                <Link href="/login" onClick={() => setMenuOpen(false)}>
                  <Button variant="outline" size="sm" className="w-full">
                    Sign in
                  </Button>
                </Link>
              ))}
          </div>
        </div>
      )}
    </header>
  );
}
