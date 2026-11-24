"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  HardDrive,
  Loader2,
  PlugZap,
  Save,
} from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import SectionTitle from "@/components/ui/SectionTitle";
import type {
  StorageSettingsInput,
  StorageSettingsView,
} from "@/validators/adminValidator";
import { parseErrorResponse } from "@/utils/error";
import {
  buttonPrimary,
  buttonSecondary,
  cardClass,
  cardPad,
  hintClass,
  inputClass,
  labelClass,
  mutedText,
} from "@/utils/styles";

const ACTIVE_LABEL: Record<StorageSettingsView["active"], string> = {
  settings: "S3 (inställningarna nedan)",
  env: "S3 (från .env på servern)",
  local: "Lokal disk på servern",
};

type TestResult = { ok: true; bucket: string } | { ok: false; message: string };

const FIELDS = [
  { key: "bucket", label: "Bucket", placeholder: "flöda-bilder" },
  { key: "region", label: "Region", placeholder: "eu-north-1" },
  { key: "accessKeyId", label: "Access key ID", placeholder: "AKIA…" },
  {
    key: "endpoint",
    label: "Endpoint (valfri)",
    placeholder: "Endast för R2, MinIO m.fl.",
  },
  {
    key: "publicUrl",
    label: "Publik bild-URL (valfri)",
    placeholder: "https://cdn.exempel.se",
  },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

export default function StorageSettingsForm({
  initial,
}: {
  initial: StorageSettingsView;
}) {
  const [values, setValues] = useState<Record<FieldKey, string>>({
    bucket: initial.bucket ?? "",
    region: initial.region ?? "",
    accessKeyId: initial.accessKeyId ?? "",
    endpoint: initial.endpoint ?? "",
    publicUrl: initial.publicUrl ?? "",
  });
  const [secret, setSecret] = useState("");
  const [view, setView] = useState(initial);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [testResult, setTestResult] = useState<TestResult | null>(null);

  const body = (): StorageSettingsInput => ({
    ...values,
    secretAccessKey: secret || undefined,
  });

  function edit(key: FieldKey, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setSaved(false);
    setTestResult(null);
  }

  async function request<T>(url: string, method: string, data: StorageSettingsInput) {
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
    setSaved(false);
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
      setSaved(true);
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
        await request<TestResult>("/api/admin/settings/storage/test", "POST", body()),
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
    <form onSubmit={handleSubmit} className={`${cardClass} ${cardPad} space-y-5`}>
      <div className="space-y-1">
        <SectionTitle>Bildlagring</SectionTitle>
        <p className={`text-sm ${mutedText}`}>
          Var kampanjbilder och logotyper sparas. Med S3 blir bilderna publikt
          nåbara, så de syns även i utskick som e-post.
        </p>
      </div>

      <p className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
        <HardDrive className="h-4 w-4 shrink-0 text-gray-500" aria-hidden />
        Nya bilder sparas just nu i:{" "}
        <span className="font-medium">{ACTIVE_LABEL[view.active]}</span>
      </p>

      <ErrorMessage message={error} />

      <fieldset disabled={!!busy} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(({ key, label, placeholder }) => (
            <div key={key}>
              <label htmlFor={`s3-${key}`} className={labelClass}>
                {label}
              </label>
              <input
                id={`s3-${key}`}
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={placeholder}
                value={values[key]}
                onChange={(e) => edit(key, e.target.value)}
                className={`${inputClass} font-mono text-sm`}
              />
            </div>
          ))}
          <div>
            <label htmlFor="s3-secret" className={labelClass}>
              Secret access key
            </label>
            <PasswordInput
              id="s3-secret"
              autoComplete="off"
              placeholder={
                view.secretHint ? `Sparad: ${view.secretHint}` : "Klistra in secret"
              }
              value={secret}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setSecret(e.target.value);
                setSaved(false);
                setTestResult(null);
              }}
            />
          </div>
        </div>
        <p className={hintClass}>
          Bucketen måste tillåta publik läsning (bucket policy) eller ligga bakom
          en CDN-adress. Secret lagras krypterat. Lämna tomt för att behålla.
          Utan bucket här används S3_* i .env, annars lokal disk.
        </p>
      </fieldset>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!!busy} className={buttonPrimary}>
            {busy === "save" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Spara
          </button>
          <button
            type="button"
            onClick={handleTest}
            disabled={!!busy}
            title="Kontrollerar att bucketen nås med nycklarna, utan att spara"
            className={buttonSecondary}
          >
            {busy === "test" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlugZap className="h-4 w-4" />
            )}
            Testa anslutning
          </button>
          {view.active === "settings" && (
            <button
              type="button"
              onClick={() => save({})}
              disabled={!!busy}
              className={buttonSecondary}
            >
              Sluta använda S3 här
            </button>
          )}
          {saved && (
            <span
              aria-live="polite"
              className="inline-flex items-center gap-1.5 text-sm text-green-700"
            >
              <Check className="h-4 w-4" />
              Sparat
            </span>
          )}
        </div>
        <div aria-live="polite">
          {testResult?.ok && (
            <p className="inline-flex items-center gap-1.5 text-sm text-green-700">
              <Check className="h-4 w-4 shrink-0" />
              Anslutningen till {testResult.bucket} fungerar.
            </p>
          )}
          {testResult && !testResult.ok && (
            <p className="inline-flex items-start gap-1.5 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {testResult.message}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
