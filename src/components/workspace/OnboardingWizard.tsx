"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BrandReviewWizard, {
  type ApprovedBrandProfile,
} from "@/components/workspace/BrandReviewWizard";
import type { ProfileFormValues } from "@/components/workspace/WorkspaceProfileForm";
import ErrorMessage from "@/components/ui/ErrorMessage";
import {
  importWorkspaceAvatar,
  removeWorkspaceAvatar,
  saveWorkspaceProfile,
  type ExtractedLogoCandidate,
} from "@/utils/campaignService";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

export default function OnboardingWizard({
  name,
  profile,
  logos,
}: {
  name: string;
  profile: ProfileFormValues & { avatarUrl: string | null };
  logos: ExtractedLogoCandidate[];
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error]);

  async function handleApprove(approved: ApprovedBrandProfile) {
    setSaving(true);
    setError("");
    try {
      if (approved.avatarUrl === null && profile.avatarUrl) {
        await removeWorkspaceAvatar();
      } else if (
        approved.avatarUrl &&
        approved.avatarUrl !== profile.avatarUrl &&
        !approved.avatarUrl.startsWith("/uploads/")
      ) {
        await importWorkspaceAvatar(approved.avatarUrl);
      }

      const handles = { ...profile.handles, ...approved.handles };
      await saveWorkspaceProfile({
        website: approved.website ?? profile.website,
        senderEmail: approved.senderEmail ?? profile.senderEmail,
        handles: Object.fromEntries(
          Object.entries(handles).map(([k, v]) => [k, v ?? ""]),
        ),
        brandColors: approved.brandColors ?? profile.brandColors,
        brandDescription: approved.brandDescription ?? "",
        targetAudience: approved.targetAudience ?? "",
        toneOfVoice: approved.toneOfVoice ?? "",
        forbiddenWords: approved.forbiddenWords ?? [],
        preferredCtaStyle: approved.preferredCtaStyle ?? "",
        platforms: approved.platforms ?? profile.platforms,
      });
      router.push(CAMPAIGNS_PATH);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunde inte spara profilen",
      );
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 text-xs">
      <div ref={errorRef}>
        <ErrorMessage message={error} />
      </div>
      <BrandReviewWizard
        name={name}
        initialDraft={{
          website: profile.website,
          senderEmail: profile.senderEmail,
          handles: Object.fromEntries(
            Object.entries(profile.handles).map(([k, v]) => [k, v ?? ""]),
          ),
          brandColors: profile.brandColors,
          logos,
          brandDescription: profile.brandDescription,
          targetAudience: profile.targetAudience,
          toneOfVoice: profile.toneOfVoice,
          forbiddenWords: profile.forbiddenWords,
          preferredCtaStyle: profile.preferredCtaStyle,
        }}
        initialLogoUrl={profile.avatarUrl}
        initialPlatforms={profile.platforms}
        approveLabel="Spara och fortsätt"
        busy={saving}
        onApply={handleApprove}
      />
    </div>
  );
}
