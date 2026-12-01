"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Megaphone,
  Settings,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { NavItem } from "@/components/layout/Header";
import { stripWorkspacePrefix } from "@/lib/domain";

const ICONS: Record<string, LucideIcon> = {
  megaphone: Megaphone,
  profile: Store,
  users: Users,
  workspaces: LayoutGrid,
  settings: Settings,
};

const PILL =
  "inline-flex select-none items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition";
const PILL_ACTIVE = "bg-pink-50 text-pink-700";
const PILL_IDLE = "text-gray-700 hover:bg-gray-100 hover:text-gray-900";

const TAB =
  "flex flex-1 select-none items-center justify-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition";
const TAB_ACTIVE = "border-pink-600 text-pink-700";
const TAB_IDLE = "border-transparent text-gray-600 hover:text-gray-900";

export default function NavBar({
  items,
  label = "Huvudmeny",
  variant = "pills",
  className = "",
}: {
  items: NavItem[];
  label?: string;
  variant?: "pills" | "tabs";
  className?: string;
}) {
  // Compare without the /w/<slug> prefix that path routing adds.
  const pathname = stripWorkspacePrefix(usePathname());
  if (!items || items.length === 0) return null;

  const tabs = variant === "tabs";
  const activeHref = items
    .map((item) => item.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <nav
      aria-label={label}
      className={`relative flex items-center ${tabs ? "overflow-x-auto" : "gap-1"} ${className}`}
    >
      {items.map((item) => {
        const active = item.href === activeHref;
        const Icon = ICONS[item.icon] ?? Megaphone;
        const style = tabs
          ? `${TAB} ${active ? TAB_ACTIVE : TAB_IDLE}`
          : `${PILL} ${active ? PILL_ACTIVE : PILL_IDLE}`;
        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            aria-current={active ? "page" : undefined}
            className={style}
          >
            <Icon
              className={`${tabs ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0 ${
                active ? "text-pink-600" : "text-gray-400"
              }`}
              aria-hidden
            />
            {/* Where space is tight (mobile tabs, pills below lg) only the
                active item shows its name; the others are icons with a title. */}
            <span
              className={
                active ? "" : tabs ? "sr-only" : "max-lg:sr-only"
              }
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
