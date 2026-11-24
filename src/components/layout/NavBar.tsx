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

const ICONS: Record<string, LucideIcon> = {
  megaphone: Megaphone,
  profile: Store,
  users: Users,
  workspaces: LayoutGrid,
  settings: Settings,
};

const PILL =
  "inline-flex select-none items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition";
const PILL_ACTIVE = "border-pink-200 bg-pink-50 text-pink-700";
const PILL_IDLE =
  "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 hover:text-black";

const TAB =
  "flex flex-1 select-none items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-sm font-medium transition";
const TAB_ACTIVE = "border-pink-600 text-pink-700";
const TAB_IDLE = "border-transparent text-gray-600 hover:text-black";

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
  const pathname = usePathname();
  if (!items || items.length === 0) return null;

  const tabs = variant === "tabs";
  const activeHref = items
    .map((item) => item.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <nav
      aria-label={label}
      className={`flex items-center ${tabs ? "" : "gap-2"} ${className}`}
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
            aria-current={active ? "page" : undefined}
            className={style}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
