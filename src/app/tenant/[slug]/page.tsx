import { redirect } from "next/navigation";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

export default async function TenantRootPage() {
  redirect(CAMPAIGNS_PATH);
}
