"use client";

import { useEffect, useState } from "react";
import { Link2, Loader2, Send, Unlink } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import ConfirmModal from "@/components/ui/ConfirmModal";
import Notice from "@/components/ui/Notice";
import Select from "@/components/ui/Select";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import { PLATFORM_LABELS } from "@/lib/campaignOptions";
import {
  PLATFORM_PROVIDER,
  PROVIDERS,
  PUBLISH_PLATFORMS,
  type MetaPageView,
  type Provider,
  type SocialAccountView,
} from "@/lib/publishing/channels";
import { parseErrorResponse } from "@/utils/error";
import {
  accentText,
  badgeNeutral,
  badgeWarn,
  buttonDangerSoft,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  mutedText,
} from "@/utils/styles";

const PROVIDER_INFO: Record<Provider, { title: string }> = {
  meta: { title: "Meta" },
  threads: { title: "Threads" },
};

const dateFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium" });

type Connections = {
  accounts: SocialAccountView[];
  metaPages: MetaPageView[];
};

export default function SocialConnections({
  initialAccounts,
  initialMetaPages,
  demo,
  canEdit,
  connected,
  connectError,
}: {
  initialAccounts: SocialAccountView[];
  initialMetaPages: MetaPageView[];
  /** Providers without an app configured: connecting is simulated. */
  demo: Record<Provider, boolean>;
  canEdit: boolean;
  connected?: Provider | null;
  connectError?: string | null;
}) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [metaPages, setMetaPages] = useState(initialMetaPages);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState(connectError ?? "");
  const [success, setSuccess] = useState(
    connected ? `${PROVIDER_INFO[connected].title} är anslutet.` : "",
  );
  const [confirmDisconnect, setConfirmDisconnect] = useState<Provider | null>(
    null,
  );

  // The OAuth callback's result is shown once: drop it from the URL so a
  // reload doesn't repeat it.
  useEffect(() => {
    if (!connected && !connectError) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("connected");
    url.searchParams.delete("connectError");
    window.history.replaceState(window.history.state, "", url);
  }, [connected, connectError]);

  async function request(
    provider: Provider,
    method: "POST" | "PATCH" | "DELETE",
    body?: { pageId: string },
  ) {
    setBusy(provider);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/workspace/connections/${provider}`, {
        method,
        ...(body && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      });
      if (!res.ok) throw new Error(await parseErrorResponse(res, "Något gick fel"));
      const data = (await res.json()) as Connections & {
        redirectUrl?: string | null;
      };
      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      setAccounts(data.accounts);
      setMetaPages(data.metaPages);
      const { title } = PROVIDER_INFO[provider];
      setSuccess(
        method === "POST"
          ? `${title} är anslutet (demo).`
          : method === "PATCH"
            ? "Sidan är bytt."
            : `${title} är frånkopplat.`,
      );
      setConfirmDisconnect(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Något gick fel");
    }
    setBusy(null);
  }

  return (
    <section className={`${cardClass} overflow-hidden text-xs`}>
      <CardHeader title="Direktpublicering" icon={Send} />

      <div className="divide-y divide-gray-200">
        {(error || success) && (
          <div aria-live="polite" className="px-6 py-4">
            {error ? (
              <Notice tone="error" onDismiss={() => setError("")}>
                {error}
              </Notice>
            ) : (
              <Notice tone="success" onDismiss={() => setSuccess("")}>
                {success}
              </Notice>
            )}
          </div>
        )}

        {PROVIDERS.map((provider) => {
          const platforms = PUBLISH_PLATFORMS.filter(
            (p) => PLATFORM_PROVIDER[p] === provider,
          );
          const connectedAccounts = accounts.filter((a) =>
            platforms.includes(a.platform),
          );
          const isConnected = connectedAccounts.length > 0;
          const { title } = PROVIDER_INFO[provider];

          return (
            <div
              key={provider}
              className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  {title}
                  {demo[provider] && <span className={badgeWarn}>Demoläge</span>}
                </h3>

                <ul className="space-y-2">
                  {platforms.map((platform) => {
                    const account = connectedAccounts.find(
                      (a) => a.platform === platform,
                    );
                    return (
                      <li key={platform} className="flex items-center gap-2.5">
                        <PlatformIcon platform={platform} size="sm" />
                        <span className="font-medium text-gray-900">
                          {PLATFORM_LABELS[platform]}
                        </span>
                        {account ? (
                          <>
                            <span className={`truncate font-medium ${accentText}`}>
                              {account.name}
                            </span>
                            {account.demo && (
                              <span className={badgeNeutral}>Demo</span>
                            )}
                            {account.tokenExpiresAt && (
                              <span className={mutedText}>
                                giltig till{" "}
                                {dateFormat.format(new Date(account.tokenExpiresAt))}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className={mutedText}>
                            {isConnected ? "Inte kopplat till sidan" : "Ej anslutet"}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {provider === "meta" && canEdit && metaPages.length > 1 && (
                  <Select
                    aria-label="Facebook-sida att publicera till"
                    value={metaPages.find((p) => p.selected)?.pageId ?? ""}
                    disabled={!!busy}
                    onChange={(e) =>
                      request("meta", "PATCH", { pageId: e.target.value })
                    }
                    className="w-full sm:w-80"
                  >
                    {metaPages.map((page) => (
                      <option key={page.pageId} value={page.pageId}>
                        {page.name} ·{" "}
                        {page.instagramUsername
                          ? `@${page.instagramUsername}`
                          : "utan Instagram"}
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              {canEdit && (
                <div className="flex shrink-0 gap-2">
                  {isConnected && (
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => setConfirmDisconnect(provider)}
                      className={`${buttonDangerSoft} ${buttonSm}`}
                    >
                      <Unlink className="h-3.5 w-3.5" aria-hidden />
                      Koppla från
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => request(provider, "POST")}
                    className={`${isConnected ? buttonSecondary : buttonPrimary} ${buttonSm}`}
                  >
                    {busy === provider ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" aria-hidden />
                    )}
                    {isConnected ? "Anslut igen" : `Anslut ${title}`}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmModal
        isOpen={!!confirmDisconnect}
        title={`Koppla från ${confirmDisconnect ? PROVIDER_INFO[confirmDisconnect].title : ""}?`}
        description="Inlägg kan inte publiceras direkt förrän kontot ansluts igen. Redan publicerade inlägg påverkas inte."
        confirmText="Koppla från"
        pending={!!busy}
        onConfirm={() => confirmDisconnect && request(confirmDisconnect, "DELETE")}
        onClose={() => setConfirmDisconnect(null)}
      />
    </section>
  );
}
