import { redirect } from "next/navigation";
import { workspaceLoginUrl } from "@/lib/domain";

export default async function TenantLoginPage({ params }) {
  const { slug } = await params;
  redirect(workspaceLoginUrl(slug));
}
