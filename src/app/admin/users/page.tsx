import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageHeader from "@/components/layout/PageHeader";
import PageWrapper from "@/components/layout/PageWrapper";
import StatCard from "@/components/ui/StatCard";
import UserTable from "@/components/admin/UserTable";
import { ADMIN_NAV_ITEMS } from "@/lib/navigation";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { canDeleteOwnAccount, listUsersForAdmin } from "@/database/users";

export const metadata: Metadata = { title: "Användare · Superadmin" };

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const users = await listUsersForAdmin();

  const stats: { label: string; value: number; href?: string }[] = [
    { label: "Användare", value: users.length },
    {
      label: "Utan arbetsyta",
      value: users.filter(
        (u) => u.role !== "SUPER_ADMIN" && u.workspaces.length === 0,
      ).length,
    },
    {
      label: "Superadmin",
      value: users.filter((u) => u.role === "SUPER_ADMIN").length,
    },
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
        <PageHeader title="Användare" />

        <dl className="grid grid-cols-3 gap-3 sm:max-w-2xl sm:gap-5">
          {stats.map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </dl>

        <UserTable
          currentUserId={user.id}
          users={users.map((u) => ({
            ...u,
            createdAt: u.createdAt.toISOString(),
            workspaces: u.workspaces.map((w) => ({
              ...w,
              joinedAt: w.joinedAt.toISOString(),
            })),
          }))}
        />
      </PageWrapper>

      <Footer />
    </div>
  );
}
