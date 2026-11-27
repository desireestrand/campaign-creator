import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import UserTable from "@/components/admin/UserTable";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { listUsersForAdmin } from "@/database/users";
import PageHeader from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Användare" };

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AdminUsersPageContent />
    </Suspense>
  );
}

async function AdminUsersPageContent() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const users = await listUsersForAdmin();

  return (
    <>
      <PageHeader title="Användare" count={users.length} />

      <UserTable
        currentUserId={user.id}
        users={users.map((u) => ({
          ...u,
          status: u.status ?? "ACTIVE",
          createdAt: u.createdAt.toISOString(),
          workspaces: u.workspaces.map((w) => ({
            ...w,
            joinedAt: w.joinedAt.toISOString(),
          })),
        }))}
      />
    </>
  );
}
