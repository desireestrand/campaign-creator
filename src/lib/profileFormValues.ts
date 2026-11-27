import type { getTenantProfile } from "@/database/tenants";
import type { ProfileFormValues } from "@/components/workspace/WorkspaceProfileForm";

type TenantProfile = NonNullable<Awaited<ReturnType<typeof getTenantProfile>>>;

export function toProfileFormValues(
  tenant: TenantProfile,
): ProfileFormValues & { avatarUrl: string | null } {
  return {
    avatarUrl: tenant.avatarUrl,
    website: tenant.website ?? "",
    senderEmail: tenant.senderEmail ?? "",
    handles: tenant.handles,
    brandColors: tenant.brandColors,
    brandDescription: tenant.brandDescription ?? "",
    targetAudience: tenant.targetAudience ?? "",
    toneOfVoice: tenant.toneOfVoice ?? "",
    forbiddenWords: tenant.forbiddenWords ?? [],
    preferredCtaStyle: tenant.preferredCtaStyle ?? "",
    platforms: tenant.platforms,
  };
}
