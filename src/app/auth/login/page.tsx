import { Suspense } from "react";
import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { parseWorkspaceSlug } from "@/lib/domain";

export const metadata: Metadata = { title: "Logga in" };

type LoginSearchParams = Promise<{ workspace?: string | string[] }>;

async function LoginForm({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const { workspace } = await searchParams;
  const workspaceParam = Array.isArray(workspace) ? workspace[0] : workspace;
  return (
    <AuthForm mode="login" workspace={parseWorkspaceSlug(workspaceParam)} />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <Suspense fallback={<AuthForm mode="login" />}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}
