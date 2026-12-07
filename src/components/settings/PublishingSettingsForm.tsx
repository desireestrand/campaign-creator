"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Send } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import SaveButton from "@/components/ui/SaveButton";
import type {
  PublishingAppView,
  PublishingSettingsInput,
  PublishingSettingsView,
} from "@/validators/adminValidator";
import type { Provider } from "@/lib/publishing/channels";
import { parseErrorResponse } from "@/utils/error";
import {
  activeValue,
  badgeSuccess,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardFooter,
  inputSingleClass,
  mutedText,
} from "@/utils/styles";

const ACTIVE_LABEL: Record<PublishingAppView["active"], string> = {
  settings: "Meta-app",
  env: "Meta-app (.env)",
  demo: "Demoläge", // DEMO: no app configured
};

const APPS: { provider: Provider; title: string }[] = [
  { provider: "meta", title: "Facebook + Instagram" },
  { provider: "threads", title: "Threads" },
];

type Draft = Record<Provider, { appId: string; secret: string; editing: boolean }>;

const draftFrom = (view: PublishingSettingsView): Draft => ({
  meta: {
    appId: view.meta.appId ?? "",
    secret: "",
    editing: !view.meta.secretHint,
  },
  threads: {
    appId: view.threads.appId ?? "",
    secret: "",
    editing: !view.threads.secretHint,
  },
});

export default function PublishingSettingsForm({
  initial,
}: {
  initial: PublishingSettingsView;
}) {
  const [view, setView] = useState(initial);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dirty = APPS.some(
    ({ provider }) =>
      draft[provider].appId !== (view[provider].appId ?? "") ||
      draft[provider].secret.trim().length > 0,
  );

  function edit(provider: Provider, patch: Partial<Draft[Provider]>) {
    setDraft((d) => ({ ...d, [provider]: { ...d[provider], ...patch } }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const body: PublishingSettingsInput = {
      metaAppId: draft.meta.appId,
      metaAppSecret: draft.meta.secret || undefined,
      threadsAppId: draft.threads.appId,
      threadsAppSecret: draft.threads.secret || undefined,
    };
    try {
      const res = await fetch("/api/admin/settings/publishing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await parseErrorResponse(res, "Kunde inte spara"));
      const { settings } = (await res.json()) as {
        settings: PublishingSettingsView;
      };
      setView(settings);
      setDraft(draftFrom(settings));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte spara");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`${cardClass} flex h-full flex-col overflow-hidden text-xs xl:col-span-2`}
    >
      <CardHeader title="Direktpublicering" icon={Send} />

      <div className="flex-1 divide-y divide-gray-200">
        {error && (
          <div className="px-6 py-4">
            <ErrorMessage message={error} />
          </div>
        )}

        <fieldset disabled={saving} className="grid divide-gray-200 lg:grid-cols-2 lg:divide-x">
          {APPS.map(({ provider, title }) => {
            const app = view[provider];
            const d = draft[provider];
            return (
              <div key={provider} className="space-y-4 p-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-gray-900">
                    {title}
                  </h3>
                  <span className="shrink-0">
                    <span className={mutedText}>Aktiv: </span>
                    <span className={activeValue}>{ACTIVE_LABEL[app.active]}</span>
                  </span>
                </div>

                <Field label="App ID" htmlFor={`${provider}-app-id`} optional>
                  <input
                    id={`${provider}-app-id`}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    inputMode="numeric"
                    placeholder="t.ex. 1234567890123456"
                    value={d.appId}
                    onChange={(e) => edit(provider, { appId: e.target.value })}
                    className={`${inputSingleClass} font-mono`}
                  />
                </Field>

                <Field
                  label="App secret"
                  htmlFor={`${provider}-secret`}
                  aside={
                    app.secretHint ? (
                      <>
                        <span className={badgeSuccess}>
                          <KeyRound className="h-3 w-3" aria-hidden />
                          Sparad
                        </span>
                        <span className="font-mono">{app.secretHint}</span>
                        <button
                          type="button"
                          onClick={() =>
                            edit(provider, { editing: !d.editing, secret: "" })
                          }
                          className={`${buttonSecondary} ${buttonSm}`}
                        >
                          {d.editing ? "Avbryt" : "Byt"}
                        </button>
                      </>
                    ) : undefined
                  }
                >
                  {d.editing && (
                    <PasswordInput
                      id={`${provider}-secret`}
                      autoComplete="off"
                      placeholder="Klistra in app secret"
                      value={d.secret}
                      onChange={(e) => edit(provider, { secret: e.target.value })}
                    />
                  )}
                </Field>

                <Field label="Redirect URI">
                  <code className="block break-all rounded-md border border-gray-200 bg-gray-50 px-2.5 py-2 font-mono text-[11px] text-gray-700 select-all">
                    {app.callbackUrl}
                  </code>
                </Field>
              </div>
            );
          })}
        </fieldset>
      </div>

      <div className={`mt-auto ${cardFooter} justify-end`}>
        <SaveButton saving={saving} dirty={dirty} />
      </div>
    </form>
  );
}
