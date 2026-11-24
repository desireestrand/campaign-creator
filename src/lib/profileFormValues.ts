import type { getTenantProfile } from "@/database/tenants";
import type { ProfileFormValues } from "@/components/workspace/WorkspaceProfileForm";
import type { HandlePlatform } from "@/validators/profileValidator";

type TenantProfile = NonNullable<Awaited<ReturnType<typeof getTenantProfile>>>;

export function toProfileFormValues(
  tenant: TenantProfile,
): ProfileFormValues & { avatarUrl: string | null } {
  return {
    avatarUrl: tenant.avatarUrl,
    website: tenant.website ?? "",
    senderEmail: tenant.senderEmail ?? "",
    handles: (tenant.handles ?? {}) as Partial<
      Record<HandlePlatform, string | null>
    >,
    brandColors: tenant.brandColors,
    brandDescription: tenant.brandDescription ?? "",
    targetAudience: tenant.targetAudience ?? "",
    toneOfVoice: tenant.toneOfVoice ?? "",
    forbiddenWords: tenant.forbiddenWords ?? [],
    preferredCtaStyle: tenant.preferredCtaStyle ?? "",
    platforms: tenant.platforms,
  };
}
