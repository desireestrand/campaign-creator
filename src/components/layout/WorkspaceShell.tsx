import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { SLUG_NOTICE_COOKIE, slugNoticeKey } from "@/lib/slugNotice";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageWrapper, { type PageWidth } from "@/components/layout/PageWrapper";
import SlugStatusNotice from "@/components/workspace/SlugStatusNotice";
import { canDeleteOwnAccount } from "@/database/users";
import { getTenantSlugStatus, getWorkspaceHeader } from "@/database/tenants";
import { rootUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH, WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { isSuperAdmin, type CurrentUser } from "@/middleware/auth";

/**
 * Frame for every workspace page. The header (logo, name, address) is loaded
 * here from the slug, so it looks the same on every page.
 */
export default async function WorkspaceShell({
  user,
  slug,
  showNav = true,
  slugNotice = true,
  width = "narrow",
  children,
}: {
  user: CurrentUser;
  slug: string;
  showNav?: boolean;
  slugNotice?: boolean;
  width?: PageWidth;
  children: ReactNode;
}) {
  const [workspace, canDeleteAccount, slugStatus, cookieStore] =
    await Promise.all([
      getWorkspaceHeader(slug),
      canDeleteOwnAccount(user),
      slugNotice ? getTenantSlugStatus(slug) : null,
      cookies(),
    ]);
  if (!workspace) notFound();

  const dismissKey =
    slugStatus?.requestedSlug &&
    slugNoticeKey(user.loginAt, slugStatus.requestedSlug);
  const showSlugNotice =
    !!slugStatus &&
    !!dismissKey &&
    cookieStore.get(SLUG_NOTICE_COOKIE)?.value !== dismissKey;

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        activeWorkspace={workspace}
        homeHref={CAMPAIGNS_PATH}
        navItems={showNav ? WORKSPACE_NAV_ITEMS : []}
        email={user.email}
        canSwitchWorkspace={user.memberships.length > 1}
        canDeleteAccount={canDeleteAccount}
        adminHref={isSuperAdmin(user) ? rootUrl("/admin") : undefined}
      />
      <PageWrapper width={width}>
        {showSlugNotice && dismissKey && (
          <SlugStatusNotice {...slugStatus} dismissKey={dismissKey} />
        )}
        {children}
      </PageWrapper>
      <Footer />
    </div>
  );
}
