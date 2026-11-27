import { Suspense } from "react";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import type { Metadata } from "next";
import VerifyAdminForm from "@/components/auth/VerifyAdminForm";

export const metadata: Metadata = { title: "Verifiera admin-e-post" };

type VerifyAdminSearchParams = Promise<{ token?: string | string[] }>;

async function VerifyAdmin({
  searchParams,
}: {
  searchParams: VerifyAdminSearchParams;
}) {
  const { token: tokenParam } = await searchParams;
  const token = typeof tokenParam === "string" ? tokenParam : "";
  return <VerifyAdminForm token={token} />;
}

export default function VerifyAdminPage({
  searchParams,
}: {
  searchParams: VerifyAdminSearchParams;
}) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <VerifyAdmin searchParams={searchParams} />
    </Suspense>
  );
}
