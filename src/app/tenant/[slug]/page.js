import { redirect } from "next/navigation";

export default async function TenantRootPage() {
  redirect("/dashboard");
}
