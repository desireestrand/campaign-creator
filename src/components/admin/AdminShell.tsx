"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Gauge,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import UserMenu from "@/components/layout/UserMenu";
import Footer from "@/components/layout/Footer";
import { countBadge, mainSpacing } from "@/utils/styles";

interface AdminShellProps {
  children: ReactNode;
  email: string;
  canDeleteAccount: boolean;
  pendingSubdomains: number;
}

interface NavEntry {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
  isActive: (pathname: string) => boolean;
}

export default function AdminShell({
  children,
  email,
  canDeleteAccount,
  pendingSubdomains,
}: AdminShellProps) {
  const pathname = usePathname();

  const primaryNav: NavEntry[] = [
    {
      key: "overview",
      label: "Översikt",
      href: "/admin",
      icon: LayoutDashboard,
      isActive: (p) => p === "/admin",
    },
    {
      key: "workspaces",
      label: "Arbetsytor",
      href: "/admin/workspaces",
      icon: LayoutGrid,
      isActive: (p) => p.startsWith("/admin/workspaces"),
    },
    {
      key: "subdomains",
      label: "Subdomäner",
      href: "/admin/subdomains",
      icon: Globe,
      badge: pendingSubdomains > 0 ? pendingSubdomains : undefined,
      isActive: (p) => p.startsWith("/admin/subdomains"),
    },
    {
      key: "ai-usage",
      label: "AI-förbrukning",
      href: "/admin/ai-usage",
      icon: Gauge,
      isActive: (p) => p.startsWith("/admin/ai-usage"),
    },
    {
      key: "users",
      label: "Användare",
      href: "/admin/users",
      icon: Users,
      isActive: (p) => p.startsWith("/admin/users"),
    },
  ];

  const settingsItem: NavEntry = {
    key: "settings",
    label: "Systeminställningar",
    href: "/admin/settings",
    icon: Settings,
    isActive: (p) => p.startsWith("/admin/settings"),
  };

  const allNav = [...primaryNav, settingsItem];

  function renderNavLink(item: NavEntry) {
    const active = item.isActive(pathname);
    const Icon = item.icon;
    return (
      <Link
        key={item.key}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
          active
            ? "bg-pink-50 text-pink-700"
            : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
        }`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              active ? "text-pink-600" : "text-gray-400"
            }`}
            aria-hidden
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge !== undefined && (
          <span className={countBadge}>{item.badge}</span>
        )}
      </Link>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="relative flex h-16 items-center justify-between px-4 sm:px-6 lg:px-0">
          <div className="flex h-full items-center lg:w-64 lg:shrink-0 lg:border-r lg:border-gray-200 lg:px-5">
            <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/floda-logo.svg"
                alt=""
                width={28}
                height={28}
                className="h-7 w-7 shrink-0"
                priority
              />
              <span className="truncate text-base font-bold tracking-tight text-gray-900">
                Flöda
              </span>
            </Link>
          </div>

          <div className="pointer-events-none absolute inset-x-0 flex justify-center lg:pointer-events-auto lg:static lg:mr-auto lg:pl-6">
            <span className="text-sm font-semibold tracking-tight text-gray-900 sm:text-base">
              Adminpanel
            </span>
          </div>

          <div className="flex items-center lg:pr-8">
            <UserMenu email={email} canDeleteAccount={canDeleteAccount} />
          </div>
        </div>

        <nav
          aria-label="Adminmeny mobil"
          className="flex overflow-x-auto border-t border-gray-100 px-2 lg:hidden"
        >
          {allNav.map((item) => {
            const active = item.isActive(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap ${
                  active
                    ? "border-pink-600 text-pink-700"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {item.label}
                {item.badge !== undefined && (
                  <span className={countBadge}>{item.badge}</span>
                )}
              </Link>
            );
          })}
        </nav>
      </header>

      <aside className="hidden w-64 shrink-0 flex-col border-r border-gray-200 bg-white lg:fixed lg:inset-y-0 lg:top-16 lg:z-20 lg:flex">
        <nav aria-label="Adminmeny" className="flex-1 space-y-1 p-3">
          {primaryNav.map(renderNavLink)}
        </nav>

        <div className="border-t border-gray-200 p-3">
          {renderNavLink(settingsItem)}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <main
          className={`mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 ${mainSpacing}`}
        >
          {children}
        </main>

        <Footer />
      </div>
    </div>
  );
}
