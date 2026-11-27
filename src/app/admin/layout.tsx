import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { canDeleteOwnAccount } from "@/database/users";
import { listTenantsForAdmin } from "@/database/tenants";

export const metadata: Metadata = {
  title: { default: "Adminpanel", template: "%s · Adminpanel" },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AdminLayoutGate>{children}</AdminLayoutGate>
    </Suspense>
  );
}

async function AdminLayoutGate({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const [canDeleteAccount, tenants] = await Promise.all([
    canDeleteOwnAccount(user),
    listTenantsForAdmin(),
  ]);

  const pendingSubdomains = tenants.filter(
    (t) => t.slugStatus === "PENDING" && t.requestedSlug,
  ).length;

  return (
    <AdminShell
      email={user.email}
      canDeleteAccount={canDeleteAccount}
      pendingSubdomains={pendingSubdomains}
    >
      {children}
    </AdminShell>
  );
}
