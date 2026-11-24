import AuthForm from "@/components/AuthForm";
import { parseWorkspaceSlug } from "@/lib/domain";

export const metadata = { title: "Logga in · Flöda" };

export default async function LoginPage({ searchParams }) {
  const { workspace } = await searchParams;
  return <AuthForm mode="login" workspace={parseWorkspaceSlug(workspace)} />;
}
