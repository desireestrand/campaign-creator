"use client";

import { useEffect, useState } from "react";
import { Link2, Loader2, Send, Unlink } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import ConfirmModal from "@/components/ui/ConfirmModal";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Select from "@/components/ui/Select";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import { PLATFORM_LABELS } from "@/lib/campaignOptions";
import {
  PLATFORM_PROVIDER,
  PROVIDERS,
  PUBLISH_PLATFORMS,
  type MetaAdAccountView,
  type MetaPageView,
  type Provider,
  type SocialAccountView,
} from "@/lib/publishing/channels";
import { parseErrorResponse } from "@/utils/error";
import {
  accentText,
  activeValue,
  badgeNeutral,
  badgeWarn,
  buttonDangerSoft,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  inputSingleClass,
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
  metaAdAccounts: MetaAdAccountView[];
};

type Selection = { pageId: string } | { adAccountId: string };

export default function SocialConnections({
  initialAccounts,
  initialMetaPages,
  initialMetaAdAccounts,
  demo,
  canEdit,
  connected,
  connectError,
}: {
  initialAccounts: SocialAccountView[];
  initialMetaPages: MetaPageView[];
  initialMetaAdAccounts: MetaAdAccountView[];
  demo: Record<Provider, boolean>;
  canEdit: boolean;
  connected?: Provider | null;
  connectError?: string | null;
}) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [metaPages, setMetaPages] = useState(initialMetaPages);
  const [metaAdAccounts, setMetaAdAccounts] = useState(initialMetaAdAccounts);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState(connectError ?? "");
  const [success, setSuccess] = useState(
    connected ? `${PROVIDER_INFO[connected].title} är anslutet.` : "",
  );
  const [confirmDisconnect, setConfirmDisconnect] = useState<Provider | null>(
    null,
  );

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
    body?: Selection,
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
      setMetaAdAccounts(data.metaAdAccounts);
      const { title } = PROVIDER_INFO[provider];
      setSuccess(
        // DEMO: a POST only gets here when there is no OAuth redirect, i.e. a demo connection.
        method === "POST"
          ? `${title} är anslutet (demo).`
          : method === "PATCH"
            ? body && "adAccountId" in body
              ? "Annonskontot är bytt."
              : "Sidan är bytt."
            : `${title} är frånkopplat.`,
      );
      setConfirmDisconnect(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Något gick fel");
      setConfirmDisconnect(null);
    }
    setBusy(null);
  }

  const connectedCount = accounts.length;

  return (
    <section className={`${cardClass} overflow-hidden text-xs`}>
      <CardHeader
        title="Direktpublicering"
        icon={Send}
        action={
          <>
            <span className={mutedText}>Anslutna:</span>
            <span className={activeValue}>
              {connectedCount}/{PUBLISH_PLATFORMS.length}
            </span>
          </>
        }
      />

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
            <div key={provider} className="space-y-3 p-6">
              <Field
                label={
                  <span className="flex items-center gap-2">
                    {title}
                    {/* DEMO: provider has no app configured */}
                    {demo[provider] && (
                      <span className={badgeWarn}>Demoläge</span>
                    )}
                  </span>
                }
                aside={
                  canEdit ? (
                    <>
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
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden
                          />
                        ) : (
                          <Link2 className="h-3.5 w-3.5" aria-hidden />
                        )}
                        {isConnected ? "Anslut igen" : "Anslut"}
                      </button>
                    </>
                  ) : undefined
                }
              >
                <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200">
                  {platforms.map((platform) => {
                    const account = connectedAccounts.find(
                      (a) => a.platform === platform,
                    );
                    return (
                      <li
                        key={platform}
                        className="flex min-h-11 items-center gap-2.5 px-3.5 py-2"
                      >
                        <PlatformIcon platform={platform} size="sm" />
                        <span className="shrink-0 font-medium text-gray-900">
                          {PLATFORM_LABELS[platform]}
                        </span>
                        <span className="ml-auto flex min-w-0 items-center gap-2">
                          {account ? (
                            <>
                              <span
                                title={account.name}
                                className={`truncate font-medium ${accentText}`}
                              >
                                {account.name}
                              </span>
                              {/* DEMO: badge for placeholder accounts */}
                              {account.demo && (
                                <span className={badgeNeutral}>Demo</span>
                              )}
                              {account.tokenExpiresAt && (
                                <span
                                  className={`shrink-0 max-sm:hidden ${mutedText}`}
                                >
                                  giltig till{" "}
                                  {dateFormat.format(
                                    new Date(account.tokenExpiresAt),
                                  )}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className={mutedText}>
                              {!isConnected
                                ? "Ej anslutet"
                                : platform === "META_ADS"
                                  ? "Inget annonskonto valt"
                                  : "Inte kopplat till sidan"}
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Field>

              {provider === "meta" && canEdit && isConnected && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {metaPages.length > 1 && (
                    <Field label="Facebook-sida" htmlFor="meta-page">
                      <Select
                        id="meta-page"
                        value={metaPages.find((p) => p.selected)?.pageId ?? ""}
                        disabled={!!busy}
                        onChange={(e) =>
                          request("meta", "PATCH", { pageId: e.target.value })
                        }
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
                    </Field>
                  )}
                  <Field label="Annonskonto" htmlFor="meta-ad-account">
                    {metaAdAccounts.length > 0 ? (
                      <Select
                        id="meta-ad-account"
                        value={
                          metaAdAccounts.find((a) => a.selected)?.adAccountId ?? ""
                        }
                        disabled={!!busy}
                        onChange={(e) =>
                          request("meta", "PATCH", {
                            adAccountId: e.target.value,
                          })
                        }
                      >
                        {!metaAdAccounts.some((a) => a.selected) && (
                          <option value="" disabled>
                            Välj annonskonto
                          </option>
                        )}
                        {metaAdAccounts.map((account) => (
                          <option
                            key={account.adAccountId}
                            value={account.adAccountId}
                            disabled={!account.active}
                          >
                            {account.name}
                            {/* DEMO: suffix for placeholder ad accounts */}
                            {account.demo && " · demo"}
                            {!account.active && " · inaktivt"}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <input
                        id="meta-ad-account"
                        type="text"
                        disabled
                        value="Inga annonskonton hittades"
                        className={inputSingleClass}
                      />
                    )}
                  </Field>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmModal
        isOpen={!!confirmDisconnect}
        title={`Koppla från ${confirmDisconnect ? PROVIDER_INFO[confirmDisconnect].title : ""}?`}
        description={
          confirmDisconnect === "meta"
            ? "Aktiva annonser pausas hos Meta först, så att de inte fortsätter kosta pengar. Publicerade inlägg påverkas inte."
            : "Publicerade inlägg påverkas inte."
        }
        confirmText="Koppla från"
        pending={!!busy}
        onConfirm={() => confirmDisconnect && request(confirmDisconnect, "DELETE")}
        onClose={() => setConfirmDisconnect(null)}
      />
    </section>
  );
}
