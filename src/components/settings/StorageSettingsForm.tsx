"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { HardDrive, KeyRound, Loader2, PlugZap, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import CardHeader from "@/components/ui/CardHeader";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import SaveButton from "@/components/ui/SaveButton";
import type {
  StorageSettingsInput,
  StorageSettingsView,
} from "@/validators/adminValidator";
import { parseErrorResponse } from "@/utils/error";
import {
  badgeSuccess,
  buttonDangerSoft,
  buttonLg,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardFooter,
  inputSingleClass,
  activeValue,
  mutedText,
} from "@/utils/styles";

const ACTIVE_LABEL: Record<StorageSettingsView["active"], string> = {
  settings: "S3",
  env: "S3 (.env)",
  local: "Lokal disk",
};

type TestResult = { ok: true; bucket: string } | { ok: false; message: string };

const FIELDS = [
  {
    key: "bucket",
    label: "Bucket",
    placeholder: "t.ex. floda-bilder",
    required: true,
  },
  { key: "region", label: "Region", placeholder: "t.ex. eu-north-1", required: true },
  {
    key: "accessKeyId",
    label: "Access key ID",
    placeholder: "t.ex. AKIA…",
    required: true,
  },
  {
    key: "endpoint",
    label: "Endpoint",
    placeholder: "t.ex. https://fra1.digitaloceanspaces.com",
    required: false,
  },
  {
    key: "publicUrl",
    label: "Publik bild-URL",
    placeholder: "t.ex. https://cdn.exempel.se",
    required: false,
  },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

export default function StorageSettingsForm({
  initial,
}: {
  initial: StorageSettingsView;
}) {
  const [view, setView] = useState(initial);
  const [values, setValues] = useState<Record<FieldKey, string>>({
    bucket: initial.bucket ?? "",
    region: initial.region ?? "",
    accessKeyId: initial.accessKeyId ?? "",
    endpoint: initial.endpoint ?? "",
    publicUrl: initial.publicUrl ?? "",
  });
  const [secret, setSecret] = useState("");
  const [editingSecret, setEditingSecret] = useState(!initial.secretHint);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [error, setError] = useState("");
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [confirmClearStorage, setConfirmClearStorage] = useState(false);

  const isDirty =
    FIELDS.some(({ key }) => values[key] !== (view[key] ?? "")) ||
    secret.trim().length > 0;

  const body = (): StorageSettingsInput => ({
    ...values,
    secretAccessKey: secret || undefined,
  });

  function edit(key: FieldKey, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setTestResult(null);
  }

  async function request<T>(
    url: string,
    method: string,
    data: StorageSettingsInput,
  ) {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Något gick fel"));
    }
    return (await res.json()) as T;
  }

  async function save(data: StorageSettingsInput) {
    setBusy("save");
    setError("");
    try {
      const { settings } = await request<{ settings: StorageSettingsView }>(
        "/api/admin/settings/storage",
        "PATCH",
        data,
      );
      setView(settings);
      setValues({
        bucket: settings.bucket ?? "",
        region: settings.region ?? "",
        accessKeyId: settings.accessKeyId ?? "",
        endpoint: settings.endpoint ?? "",
        publicUrl: settings.publicUrl ?? "",
      });
      setSecret("");
      setEditingSecret(!settings.secretHint);
      setConfirmClearStorage(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte spara");
    } finally {
      setBusy(null);
    }
  }

  async function handleTest() {
    setBusy("test");
    setTestResult(null);
    try {
      setTestResult(
        await request<TestResult>(
          "/api/admin/settings/storage/test",
          "POST",
          body(),
        ),
      );
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Testet misslyckades",
      });
    } finally {
      setBusy(null);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save(body());
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className={`${cardClass} flex h-full flex-col overflow-hidden text-xs`}
      >
        <CardHeader
          title="Lagring"
          icon={HardDrive}
          action={
            <>
              <span className={mutedText}>Aktiv:</span>
              <span className={activeValue}>{ACTIVE_LABEL[view.active]}</span>
              {view.active === "settings" && (
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => setConfirmClearStorage(true)}
                  className={`${buttonDangerSoft} ${buttonSm}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  Återställ
                </button>
              )}
            </>
          }
        />

        <div className="flex-1 divide-y divide-gray-200">
          {error && (
            <div className="px-6 py-4">
              <ErrorMessage message={error} />
            </div>
          )}

          <fieldset disabled={!!busy} className="divide-y divide-gray-200">
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              {FIELDS.map(({ key, label, placeholder, required }) => (
                <Field
                  key={key}
                  label={label}
                  htmlFor={`s3-${key}`}
                  optional={!required}
                  className={key === "publicUrl" ? "sm:col-span-2" : ""}
                >
                  <input
                    id={`s3-${key}`}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={placeholder}
                    value={values[key]}
                    onChange={(e) => edit(key, e.target.value)}
                    className={`${inputSingleClass} font-mono`}
                  />
                </Field>
              ))}
            </div>

            <Field
              label="Secret access key"
              htmlFor="s3-secret"
              className="p-6"
              aside={
                view.secretHint ? (
                  <>
                    <span className={badgeSuccess}>
                      <KeyRound className="h-3 w-3" aria-hidden />
                      Sparad
                    </span>
                    <span className="font-mono">{view.secretHint}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSecret((v) => !v);
                        setSecret("");
                      }}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      {editingSecret ? "Avbryt" : "Byt nyckel"}
                    </button>
                  </>
                ) : undefined
              }
            >
              {editingSecret && (
                <PasswordInput
                  id="s3-secret"
                  autoComplete="off"
                  placeholder="Klistra in secret access key"
                  value={secret}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    setSecret(e.target.value);
                    setTestResult(null);
                  }}
                />
              )}
            </Field>
          </fieldset>

          {testResult && (
            <div aria-live="polite" className="px-6 py-4">
              {testResult.ok ? (
                <Notice tone="success">
                  <span className="font-mono">{testResult.bucket}</span>
                </Notice>
              ) : (
                <Notice tone="error">{testResult.message}</Notice>
              )}
            </div>
          )}
        </div>

        <div className={`mt-auto ${cardFooter}`}>
          <button
            type="button"
            onClick={handleTest}
            disabled={!!busy}
            className={`${buttonSecondary} ${buttonLg}`}
          >
            {busy === "test" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <PlugZap className="h-4 w-4" aria-hidden />
            )}
            Testa
          </button>

          <SaveButton
            saving={busy === "save"}
            dirty={isDirty}
            disabled={busy === "test"}
          />
        </div>
      </form>

      <ConfirmModal
        isOpen={confirmClearStorage}
        title="Återställ S3-inställningar?"
        description="Sparade S3-uppgifter tas bort."
        confirmText="Återställ"
        pending={busy === "save"}
        onConfirm={() => save({})}
        onClose={() => setConfirmClearStorage(false)}
      />
    </>
  );
}
