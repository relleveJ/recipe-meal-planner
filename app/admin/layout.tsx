"use client";

import { useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { AdminNav } from "./admin-nav";

function AdminRoleGuard() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      try {
        const res = await fetch("/api/v1/profile");
        if (!active) return;
        if (!res.ok) {
          router.replace("/login");
          return;
        }
        const data = await res.json();
        if (data.profile?.role !== "admin" || data.profile?.is_active === false) {
          router.replace("/dashboard");
        }
      } catch {
        if (active) router.replace("/dashboard");
      }
    }

    verifyAdmin();

    return () => {
      active = false;
    };
  }, [router]);

  return null;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <AdminRoleGuard />
      <Suspense fallback={<div className="h-12 border-b bg-muted/40" />}>
        <AdminNav />
      </Suspense>
      {children}
    </div>
  );
}
