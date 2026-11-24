import { tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

export async function goToWorkspace({
  slug,
  target = window,
}: {
  slug: string;
  target?: Window | null;
}): Promise<string | void> {
  (target ?? window).location.href = tenantUrl(slug, CAMPAIGNS_PATH);
}
