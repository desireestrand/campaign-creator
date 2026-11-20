"use client";

import { useEffect, useRef, useState } from "react";

import { ChevronRight, Loader2 } from "lucide-react";
import BrandAvatar from "./BrandAvatar";
import ErrorMessage from "./ErrorMessage";
import UserMenu from "./UserMenu";
import AuthLayout from "./AuthLayout";
import { goToWorkspace } from "@/utils/workspaceNav";
import { ROOT_DOMAIN } from "@/lib/domain";
import { badgeOwner, mutedText } from "@/utils/styles";

export default function WorkspacePicker({ email, workspaces }) {
  const [opening, setOpening] = useState(null);
  const [error, setError] = useState("");
  const autoOpened = useRef(false);

  async function open(slug) {
    setOpening(slug);
    setError("");
    const failure = await goToWorkspace({ slug });
    if (failure) {
      setError(failure);
      setOpening(null);
    }
  }

  useEffect(() => {
    if (workspaces.length === 1 && !autoOpened.current) {
      autoOpened.current = true;
      open(workspaces[0].slug);
    }
  }, [workspaces]);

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
