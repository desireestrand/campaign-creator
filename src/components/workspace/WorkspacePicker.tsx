"use client";

import { useState } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import BrandAvatar from "@/components/ui/BrandAvatar";
import ErrorMessage from "@/components/ui/ErrorMessage";
import UserMenu from "@/components/layout/UserMenu";
import AuthLayout from "@/components/auth/AuthLayout";
import { goToWorkspace } from "@/utils/workspaceNav";
import { ROOT_DOMAIN } from "@/lib/domain";
import type { BrandProfileLike } from "@/lib/brandProfile";
import type { MemberRole } from "@prisma/client";
import { badgeOwner, mutedText } from "@/utils/styles";

export interface PickerWorkspace {
  slug: string;
  name: string;
  role: MemberRole;
  profile: BrandProfileLike | null;
}

export default function WorkspacePicker({
  email,
  workspaces,
}: {
  email: string;
  workspaces: PickerWorkspace[];
}) {
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function open(slug: string) {
    setOpening(slug);
    setError("");
    const failure = await goToWorkspace({ slug });
    if (failure) {
      setError(failure);
      setOpening(null);
    }
  }

  return (
    <AuthLayout
      title="Välj arbetsyta"
      footer={<UserMenu email={email} canDeleteAccount />}
    >
      <ErrorMessage message={error} />

      {workspaces.length === 0 ? (
        <p className={`text-sm ${mutedText}`}>
          Du är inte med i någon arbetsyta. Be en ägare om en inbjudan.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {workspaces.map((w) => (
            <li key={w.slug}>
              <button
                type="button"
                onClick={() => open(w.slug)}
                disabled={!!opening}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-gray-50 disabled:opacity-60"
              >
                <BrandAvatar
                  name={w.name}
                  profile={w.profile}
                  className="h-10 w-10 text-base"
                  shape="rounded-lg"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{w.name}</span>
                    {w.role === "OWNER" && (
                      <span className={badgeOwner}>Ägare</span>
                    )}
                  </span>
                  <span
                    className={`block truncate font-mono text-xs ${mutedText}`}
                  >
                    {w.slug}.{ROOT_DOMAIN}
                  </span>
                </span>
                {opening === w.slug ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </AuthLayout>
  );
}
