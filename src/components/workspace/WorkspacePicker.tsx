"use client";

import { useState } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import BrandAvatar from "@/components/ui/BrandAvatar";
import ErrorMessage from "@/components/ui/ErrorMessage";
import UserMenu from "@/components/layout/UserMenu";
import AuthLayout from "@/components/auth/AuthLayout";
import { goToWorkspace } from "@/utils/workspaceNav";
import { workspaceHost } from "@/lib/domain";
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
      <div className="space-y-4">
        <ErrorMessage message={error} />

        {workspaces.length === 0 ? (
          <p className={mutedText}>Du tillhör ingen arbetsyta ännu.</p>
        ) : (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200">
            {workspaces.map((w) => (
              <li key={w.slug}>
                <button
                  type="button"
                  onClick={() => open(w.slug)}
                  disabled={!!opening}
                  className="flex h-14 w-full items-center gap-3 px-4 text-left transition hover:bg-gray-50 disabled:opacity-60"
                >
                  <BrandAvatar
                    name={w.name}
                    profile={w.profile}
                    className="h-8 w-8 text-xs"
                    shape="rounded-lg"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold text-gray-900">
                        {w.name}
                      </span>
                      {w.role === "OWNER" && (
                        <span className={badgeOwner}>Ägare</span>
                      )}
                    </span>
                    <span className={`block truncate font-mono ${mutedText}`}>
                      {workspaceHost(w.slug)}
                    </span>
                  </span>
                  {opening === w.slug ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin text-pink-600"
                      aria-hidden
                    />
                  ) : (
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-gray-400"
                      aria-hidden
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AuthLayout>
  );
}
