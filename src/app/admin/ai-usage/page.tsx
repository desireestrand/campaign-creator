import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PageHeader from "@/components/layout/PageHeader";
import AiUsageTable from "@/components/admin/AiUsageTable";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { listTenantAiUsage } from "@/database/aiUsage";
import { currentUsagePeriod } from "@/lib/ai/usage";
import { formatMonth } from "@/utils/format";
import { badgeAccent } from "@/utils/styles";

export const metadata: Metadata = { title: "AI-förbrukning" };

export default function AdminAiUsagePage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AdminAiUsageContent />
    </Suspense>
  );
}

async function AdminAiUsageContent() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const { start } = currentUsagePeriod();
  const rows = await listTenantAiUsage(start);

  return (
    <>
      <PageHeader
        title="AI-förbrukning"
        badge={<span className={badgeAccent}>{formatMonth(start)}</span>}
      />
      <AiUsageTable rows={rows} />
    </>
  );
}
