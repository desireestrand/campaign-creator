import { redirect } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageHeader from "@/components/PageHeader";
import PageWrapper from "@/components/PageWrapper";
import StatCard from "@/components/StatCard";
import TenantTable from "@/components/TenantTable";
import { ADMIN_NAV_ITEMS } from "@/lib/navigation";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { listTenantsForAdmin } from "@/database/tenants";
import { countUsers } from "@/database/users";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const [tenants, userCount] = await Promise.all([
    listTenantsForAdmin(),
    countUsers(),
  ]);

  const campaignCount = tenants.reduce((n, t) => n + t._count.campaigns, 0);
  const stats = [
    { label: "Arbetsytor", value: tenants.length },
    { label: "Användare", value: userCount, href: "/admin/users" },
    { label: "Kampanjer", value: campaignCount },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        title="Flöda"
        subtitle="Adminpanel"
        homeHref="/admin"
        navItems={ADMIN_NAV_ITEMS}
        email={user.email}
      />

      <PageWrapper>
        <PageHeader title="Arbetsytor" />

        <dl className="grid grid-cols-3 gap-3 sm:max-w-2xl sm:gap-5">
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
