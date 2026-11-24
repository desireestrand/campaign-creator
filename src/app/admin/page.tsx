import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageHeader from "@/components/layout/PageHeader";
import PageWrapper from "@/components/layout/PageWrapper";
import StatCard from "@/components/ui/StatCard";
import TenantTable from "@/components/admin/TenantTable";
import { ADMIN_NAV_ITEMS } from "@/lib/navigation";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { listTenantsForAdmin } from "@/database/tenants";
import { canDeleteOwnAccount, countUsers } from "@/database/users";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const [tenants, userCount] = await Promise.all([
    listTenantsForAdmin(),
    countUsers(),
  ]);

  const campaignCount = tenants.reduce((n, t) => n + t._count.campaigns, 0);
  const pendingSlugs = tenants.filter((t) => t.slugStatus === "PENDING").length;
  const stats: { label: string; value: number; href?: string }[] = [
    { label: "Arbetsytor", value: tenants.length },
    { label: "Användare", value: userCount, href: "/admin/users" },
    { label: "Kampanjer", value: campaignCount },
    { label: "Adresser att granska", value: pendingSlugs },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        title="Flöda"
        subtitle="Adminpanel"
        homeHref="/admin"
        navItems={ADMIN_NAV_ITEMS}
        email={user.email}
        canDeleteAccount={await canDeleteOwnAccount(user)}
      />

      <PageWrapper>
        <PageHeader title="Arbetsytor" />

        <dl className="grid grid-cols-2 gap-3 sm:max-w-3xl sm:grid-cols-4 sm:gap-5">
          {stats.map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </dl>

        <TenantTable tenants={tenants} />
      </PageWrapper>

      <Footer />
    </div>
  );
}
