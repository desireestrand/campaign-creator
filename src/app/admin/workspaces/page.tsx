import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import TenantTable, { type AdminTenant } from "@/components/admin/TenantTable";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { listTenantsForAdmin } from "@/database/tenants";
import PageHeader from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Arbetsytor" };

export default function AdminWorkspacesPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AdminWorkspacesContent />
    </Suspense>
  );
}

async function AdminWorkspacesContent() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const rawTenants = await listTenantsForAdmin();

  const tenants: AdminTenant[] = rawTenants.map((t) => ({
    ...t,
    createdAt: t.createdAt.toISOString(),
    users: t.users.map((u) => ({
      ...u,
      createdAt: u.createdAt.toISOString(),
    })),
  }));

  return (
    <>
      <PageHeader title="Arbetsytor" count={tenants.length} />

      <TenantTable tenants={tenants} />
    </>
  );
}
