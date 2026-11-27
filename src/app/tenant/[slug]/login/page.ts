import { redirect } from "next/navigation";
import { workspaceLoginUrl } from "@/lib/domain";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function TenantLoginPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(workspaceLoginUrl(slug));
}
