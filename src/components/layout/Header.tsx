import Link from "next/link";
import Image from "next/image";
import NavBar from "@/components/layout/NavBar";
import UserMenu from "@/components/layout/UserMenu";
import BrandAvatar from "@/components/ui/BrandAvatar";
import type { WorkspaceOption } from "@/components/layout/WorkspaceSwitcher";
import type { ReactNode } from "react";
import { workspaceHost } from "@/lib/domain";
import { mutedText } from "@/utils/styles";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  align?: string;
}

interface Props {
  title?: string;
  subtitle?: string;
  homeHref?: string;
  navItems?: NavItem[];
  email?: string | null;
  canSwitchWorkspace?: boolean;
  canDeleteAccount?: boolean;
  activeWorkspace?: WorkspaceOption;
  breadcrumb?: ReactNode;
  rightSlot?: ReactNode;
  below?: ReactNode;
  adminHref?: string;
}

export default function Header({
  title = "Flöda",
  subtitle,
  homeHref = "/",
  navItems = [],
  email,
  canSwitchWorkspace = false,
  canDeleteAccount = false,
  activeWorkspace,
  breadcrumb,
  rightSlot,
  below,
  adminHref,
}: Props) {
  const leftItems = navItems.filter((item) => item.align !== "right");
  const rightItems = navItems.filter((item) => item.align === "right");

  return (
    <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-4 lg:gap-5">
          {breadcrumb ? (
            breadcrumb
          ) : activeWorkspace ? (
            <Link
              href={homeHref}
              className="flex min-w-0 items-center gap-2.5 rounded-lg py-1 transition hover:opacity-90"
            >
              <BrandAvatar
                name={activeWorkspace.name}
                profile={activeWorkspace}
                className="h-8 w-8 text-xs"
                shape="rounded-lg"
              />
              <span className="min-w-0">
                <span className="block max-w-48 truncate text-base font-bold tracking-tight leading-tight text-gray-900">
                  {activeWorkspace.name}
                </span>
                <span
                  className={`block truncate font-mono text-xs ${mutedText}`}
                >
                  {workspaceHost(activeWorkspace.slug)}
                </span>
              </span>
            </Link>
          ) : (
            <Link
              href={homeHref}
              className="flex min-w-0 items-center gap-2.5 rounded-md"
            >
              <Image
                src="/floda-logo.png"
                alt=""
                width={28}
                height={28}
                className="h-7 w-7 shrink-0"
                priority
              />
              <span className="min-w-0">
                <span className="block truncate text-base font-bold tracking-tight text-gray-900">
                  {title}
                </span>
                {subtitle && (
                  <span
                    className={`block truncate font-mono text-xs ${mutedText}`}
                  >
                    {subtitle}
                  </span>
                )}
              </span>
            </Link>
          )}

          {leftItems.length > 0 && !breadcrumb && (
            <>
              <span
                aria-hidden
                className="hidden h-5 w-px bg-gray-200 sm:block"
              />
              <NavBar items={leftItems} className="max-sm:hidden" />
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <NavBar
            items={rightItems}
            label="Arbetsytans inställningar"
            className="max-sm:hidden"
          />
          {rightSlot ?? (
            <UserMenu
              email={email}
              canSwitchWorkspace={canSwitchWorkspace}
              canDeleteAccount={canDeleteAccount}
              adminHref={adminHref}
            />
          )}
        </div>
      </div>

      {navItems.length > 0 && (
        <NavBar
          items={navItems}
          variant="tabs"
          className="border-t border-gray-100 sm:hidden"
        />
      )}
      {below}
    </header>
  );
}
