"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Users, Mail, Shield } from "lucide-react";

export function AdminNav() {
  const pathname = usePathname();

  const links = [
    { href: "/admin", label: "Overview", icon: BarChart3, exact: true },
    { href: "/admin/users", label: "Users & Access", icon: Users, exact: false },
    { href: "/admin/email-logs", label: "Email Logs", icon: Mail, exact: false },
  ];

  return (
    <div className="border-b bg-muted/40">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2 py-3">
          <Shield className="size-5 text-primary" />
          <span className="font-bold text-sm tracking-tight">Admin Console</span>
        </div>
        <nav className="flex space-x-1 sm:space-x-4">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = link.exact
              ? pathname === link.href
              : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`inline-flex items-center gap-2 border-b-2 px-3 py-3 text-xs sm:text-sm font-medium transition-colors ${
                  isActive
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                }`}
              >
                <Icon className="size-4" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
