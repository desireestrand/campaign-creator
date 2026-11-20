import Link from "next/link";
import Image from "next/image";
import NavBar from "./NavBar";
import UserMenu from "./UserMenu";
import { accentText, containerClass, mutedText } from "@/utils/styles";

export default function Header({
  title = "Flöda",
  subtitle,
  homeHref = "/",
  navItems = [],
  email,
  canSwitchWorkspace = false,
  canDeleteAccount = false,
  breadcrumb,
  rightSlot,
  below,
  adminHref,
}) {
  const leftItems = navItems.filter((item) => item.align !== "right");
  const rightItems = navItems.filter((item) => item.align === "right");

  return (
    <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
      <div
        className={`${containerClass} flex h-16 items-center justify-between gap-3 sm:gap-6`}
      >
        <div className="flex min-w-0 items-center gap-6 lg:gap-8">
          {breadcrumb ?? (
            <Link
              href={homeHref}
              className="flex min-w-0 items-center gap-2.5 rounded-md"
            >
              <Image
                src="/floda-logo.png"
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 shrink-0"
                preload
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold leading-tight text-gray-900">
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

          <NavBar items={leftItems} className="max-sm:hidden" />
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
