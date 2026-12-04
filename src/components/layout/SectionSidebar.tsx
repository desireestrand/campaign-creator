"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  FileText,
  Globe,
  Send,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { stripWorkspacePrefix } from "@/lib/domain";

const ICONS = {
  send: Send,
  sparkles: Sparkles,
  globe: Globe,
  posts: FileText,
  trophy: Trophy,
} satisfies Record<string, LucideIcon>;

export interface SectionNavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
}

/** Longest matching href wins, so "/settings" isn't active on "/settings/ai". */
function activeHref(items: SectionNavItem[], pathname: string) {
  return items
    .map((i) => i.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

function SectionLinks({
  items,
  label,
  query,
}: {
  items: SectionNavItem[];
  label: string;
  /** Current query string, kept when switching section (e.g. ?campaign=). */
  query: string;
}) {
  const pathname = stripWorkspacePrefix(usePathname());
  const current = activeHref(items, pathname);
  const hrefFor = (href: string) => (query ? `${href}?${query}` : href);

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-gray-200 bg-white lg:fixed lg:inset-y-0 lg:top-16 lg:z-10 lg:flex lg:flex-col">
        <nav aria-label={label} className="flex-1 space-y-1 p-3">
          {items.map((item) => {
            const active = item.href === current;
            const Icon = ICONS[item.icon];
            return (
              <Link
                key={item.href}
                href={hrefFor(item.href)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-pink-50 text-pink-700"
                    : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? "text-pink-600" : "text-gray-400"}`}
                  aria-hidden
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <nav
        aria-label={`${label} mobil`}
        className="flex overflow-x-auto border-b border-gray-200 bg-white px-2 lg:hidden"
      >
        {items.map((item) => {
          const active = item.href === current;
          const Icon = ICONS[item.icon];
          return (
            <Link
              key={item.href}
              href={hrefFor(item.href)}
              aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap ${
                active
                  ? "border-pink-600 text-pink-700"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function SectionLinksWithQuery(props: { items: SectionNavItem[]; label: string }) {
  const query = useSearchParams().toString();
  return <SectionLinks {...props} query={query} />;
}

/** Admin-style section menu: fixed sidebar on desktop, tab row on mobile. */
export default function SectionSidebar({
  items,
  label,
  keepQuery = false,
}: {
  items: SectionNavItem[];
  label: string;
  keepQuery?: boolean;
}) {
  if (!keepQuery) return <SectionLinks items={items} label={label} query="" />;
  return (
    <Suspense fallback={<SectionLinks items={items} label={label} query="" />}>
      <SectionLinksWithQuery items={items} label={label} />
    </Suspense>
  );
}
