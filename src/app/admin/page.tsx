import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  LayoutGrid,
  Megaphone,
  Users,
  type LucideIcon,
} from "lucide-react";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PageHeader from "@/components/layout/PageHeader";
import SubdomainQueueTable from "@/components/admin/SubdomainQueueTable";
import CampaignsChart from "@/components/admin/CampaignsChart";
import type { AdminTenant } from "@/components/admin/TenantTable";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { listTenantsForAdmin } from "@/database/tenants";
import { getWeeklyCampaignStats } from "@/database/campaigns";
import { countUsers } from "@/database/users";
import {
  countBadge,
  buttonSecondary,
  buttonSm,
  cardClass,
  iconTile,
  mutedText,
  sectionTitle,
  subtleText,
} from "@/utils/styles";

export const metadata: Metadata = { title: "Översikt" };

interface HeroStat {
  label: string;
  value: number;
  icon: LucideIcon;
  href?: string;
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AdminOverviewContent />
    </Suspense>
  );
}

async function AdminOverviewContent() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const [rawTenants, userCount, weeklyCampaigns] = await Promise.all([
    listTenantsForAdmin(),
    countUsers(),
    getWeeklyCampaignStats(),
  ]);

  const tenants: AdminTenant[] = rawTenants.map((t) => ({
    ...t,
    createdAt: t.createdAt.toISOString(),
    users: t.users.map((u) => ({
      ...u,
      createdAt: u.createdAt.toISOString(),
    })),
  }));

  const campaignCount = tenants.reduce((n, t) => n + t._count.campaigns, 0);
  const pendingCount = tenants.filter(
    (t) => t.slugStatus === "PENDING" && Boolean(t.requestedSlug),
  ).length;
  const weeklyTotal = weeklyCampaigns.reduce((n, d) => n + d.count, 0);

  const stats: HeroStat[] = [
    {
      label: "Arbetsytor",
      value: tenants.length,
      icon: LayoutGrid,
      href: "/admin/workspaces",
    },
    {
      label: "Användare",
      value: userCount,
      icon: Users,
      href: "/admin/users",
    },
    {
      label: "Kampanjer",
      value: campaignCount,
      icon: Megaphone,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Översikt" />

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          const content = (
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <dt className={`text-sm font-medium ${mutedText}`}>
                  {stat.label}
                </dt>
                <dd className="text-3xl font-bold tracking-tight tabular-nums text-gray-900 sm:text-4xl">
                  {stat.value}
                </dd>
              </div>
              <div className={iconTile}>
                <Icon className="h-5 w-5" aria-hidden />
              </div>
            </div>
          );

          const baseClass = `${cardClass} flex flex-col justify-between p-6`;

          return stat.href ? (
            <Link
              key={stat.label}
              href={stat.href}
              className={`${baseClass} transition-colors hover:border-pink-600 hover:bg-pink-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-600`}
            >
              {content}
              <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-3.5 text-xs text-pink-600">
                <span>Visa alla</span>
                <ArrowRight className="h-4 w-4" aria-hidden />
              </div>
            </Link>
          ) : (
            <div key={stat.label} className={baseClass}>
              {content}
            </div>
          );
        })}
      </dl>

      <section className="space-y-3" aria-labelledby="subdomain-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 id="subdomain-heading" className={sectionTitle}>
              Subdomänförfrågningar
            </h2>
            {pendingCount > 0 && (
              <span className={countBadge}>
                {pendingCount}
                <span className="sr-only"> väntar</span>
              </span>
            )}
          </div>
          <Link
            href="/admin/subdomains"
            className={`${buttonSecondary} ${buttonSm}`}
          >
            Visa alla
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <SubdomainQueueTable tenants={tenants} pendingOnly />
      </section>

      <section className="space-y-3" aria-labelledby="activity-heading">
        <h2 id="activity-heading" className={sectionTitle}>
          Kampanjer senaste veckan
          <span className={`ml-1.5 font-normal ${subtleText}`}>
            ({weeklyTotal})
          </span>
        </h2>
        <CampaignsChart data={weeklyCampaigns} />
      </section>
    </div>
  );
}
