import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import SubdomainQueueTable from "@/components/admin/SubdomainQueueTable";
import type { AdminTenant } from "@/components/admin/TenantTable";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { listTenantsForAdmin } from "@/database/tenants";
import PageHeader from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Subdomäner" };

export default function AdminSubdomainsPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AdminSubdomainsContent />
    </Suspense>
  );
}

async function AdminSubdomainsContent() {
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
      <PageHeader title="Subdomäner" count={tenants.length} />

      <SubdomainQueueTable tenants={tenants} />
    </>
  );
}
