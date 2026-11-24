"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import type { Platform } from "@prisma/client";
import {
  ArrowRight,
  Check,
  ImageUp,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import BrandAvatar from "@/components/ui/BrandAvatar";
import SectionTitle from "@/components/ui/SectionTitle";
import ErrorMessage from "@/components/ui/ErrorMessage";
import {
  removeWorkspaceAvatar,
  saveWorkspaceProfile,
  uploadWorkspaceAvatar,
} from "@/utils/campaignService";
import { domainFor, emailFor, handleFor } from "@/lib/brandProfile";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/campaignOptions";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import {
  BRAND_DESCRIPTION_MAX,
  MAX_BRAND_COLORS,
  type HandlePlatform,
  type WorkspaceProfile,
} from "@/validators/profileValidator";
import {
  buttonDangerSoft,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardPad,
  hintClass,
  inputClass,
  labelClass,
  subtleText,
} from "@/utils/styles";

type Handles = Partial<Record<HandlePlatform, string | null>>;

export interface ProfileFormValues {
  website: string;
  senderEmail: string;
  handles: Handles;
  brandColors: string[];
  brandDescription: string;
  targetAudience: string;
  toneOfVoice: string;
  forbiddenWords: string[];
  preferredCtaStyle: string;
  platforms: Platform[];
}

interface Props {
  name: string;
  initialProfile: ProfileFormValues & { avatarUrl: string | null };
  onboarding?: boolean;
}

const ALL_PLATFORMS = PLATFORMS as Platform[];

const HANDLE_PLATFORM: Record<HandlePlatform, Platform> = {
  instagram: "INSTAGRAM",
  facebook: "FACEBOOK",
  linkedin: "LINKEDIN",
  tiktok: "TIKTOK",
  x: "X",
};

interface PreviewProfile {
  avatarUrl?: string | null;
  website?: string | null;
  senderEmail?: string | null;
  handles?: Handles;
  brandColors?: string[];
}

type SnapshotInput = Partial<
  Omit<WorkspaceProfile, "forbiddenWords" | "handles">
> & {
  handles?: Handles | null;
  forbiddenWords?: string[] | string | null;
};

const HANDLE_FIELDS: { key: HandlePlatform; label: string }[] = [
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "tiktok", label: "TikTok" },
  { key: "x", label: "X" },
];

const PREVIEW_ROWS: {
  label: string;
  line: (p: PreviewProfile, n: string) => string;
}[] = [
  { label: "Instagram", line: (p, n) => `@${handleFor(p, "instagram", n)}` },
  { label: "TikTok", line: (p, n) => `@${handleFor(p, "tiktok", n)}` },
  { label: "X", line: (p, n) => `@${handleFor(p, "x", n)}` },
  { label: "Facebook · LinkedIn", line: (p, n) => domainFor(p, n) },
  { label: "E-post", line: (p, n) => emailFor(p, n) },
];

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

function snapshot({
  website,
  senderEmail,
  handles,
  brandColors,
  brandDescription,
  targetAudience,
  toneOfVoice,
  forbiddenWords,
  preferredCtaStyle,
  platforms,
}: SnapshotInput): string {
  return JSON.stringify({
    website: website ?? "",
    senderEmail: senderEmail ?? "",
    handles: Object.fromEntries(
      HANDLE_FIELDS.map(({ key }) => [key, handles?.[key] ?? ""]),
    ),
    brandColors: brandColors ?? [],
    brandDescription: brandDescription ?? "",
    targetAudience: targetAudience ?? "",
    toneOfVoice: toneOfVoice ?? "",
    forbiddenWords: Array.isArray(forbiddenWords)
      ? forbiddenWords.join("\n")
      : (forbiddenWords ?? ""),
    preferredCtaStyle: preferredCtaStyle ?? "",
    platforms: ALL_PLATFORMS.filter((p) => platforms?.includes(p)),
  });
}

export default function WorkspaceProfileForm({
  name,
  initialProfile,
  onboarding = false,
}: Props) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialProfile.avatarUrl,
  );
  const [website, setWebsite] = useState(initialProfile.website);
  const [senderEmail, setSenderEmail] = useState(initialProfile.senderEmail);
  const [handles, setHandles] = useState<Handles>(initialProfile.handles);
  const [colors, setColors] = useState<string[]>(initialProfile.brandColors);
  const [brandDescription, setBrandDescription] = useState(
    initialProfile.brandDescription ?? "",
  );
  const [targetAudience, setTargetAudience] = useState(
    initialProfile.targetAudience ?? "",
  );
  const [toneOfVoice, setToneOfVoice] = useState(
    initialProfile.toneOfVoice ?? "",
  );
  const [forbiddenWords, setForbiddenWords] = useState(
    (initialProfile.forbiddenWords ?? []).join("\n"),
  );
  const [preferredCtaStyle, setPreferredCtaStyle] = useState(
    initialProfile.preferredCtaStyle ?? "",
  );
  const [platforms, setPlatforms] = useState<Platform[]>(
    initialProfile.platforms,
  );
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState("");
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    snapshot(initialProfile),
  );

  const current = {
    website,
    senderEmail,
    handles,
    brandColors: colors,
    brandDescription,
    targetAudience,
    toneOfVoice,
    forbiddenWords,
    preferredCtaStyle,
    platforms,
  };
  const dirty = snapshot(current) !== savedSnapshot;

  function togglePlatform(platform: Platform) {
    edited(() =>
      setPlatforms((ps) =>
        ps.includes(platform)
          ? ps.filter((p) => p !== platform)
          : ALL_PLATFORMS.filter((p) => p === platform || ps.includes(p)),
      ),
    );
  }

  const preview: PreviewProfile = {
    avatarUrl,
    website,
    senderEmail,
    handles,
    brandColors: colors.filter(isHex),
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!justSaved) return;
    const t = setTimeout(() => setJustSaved(false), 2500);
    return () => clearTimeout(t);
  }, [justSaved]);

  function edited(update: () => void) {
    setJustSaved(false);
    update();
  }

  function handleDiscard() {
    const saved = JSON.parse(savedSnapshot) as Omit<
      ProfileFormValues,
      "forbiddenWords"
    > & { forbiddenWords: string };
    setPlatforms(saved.platforms);
    setWebsite(saved.website);
    setSenderEmail(saved.senderEmail);
    setHandles(saved.handles);
    setColors(saved.brandColors);
    setBrandDescription(saved.brandDescription);
    setTargetAudience(saved.targetAudience);
    setToneOfVoice(saved.toneOfVoice);
    setForbiddenWords(saved.forbiddenWords);
    setPreferredCtaStyle(saved.preferredCtaStyle);
    setError("");
  }

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarBusy(true);
    setError("");
    try {
      const { avatarUrl: url } = await uploadWorkspaceAvatar(file);
      setAvatarUrl(url);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Uppladdningen misslyckades",
      );
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleAvatarRemove() {
    setAvatarBusy(true);
    setError("");
    try {
      await removeWorkspaceAvatar();
      setAvatarUrl(null);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunde inte ta bort bilden",
      );
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { profile }: { profile: WorkspaceProfile } =
        await saveWorkspaceProfile({
        website,
        senderEmail,
        handles: Object.fromEntries(
          HANDLE_FIELDS.map(({ key }) => [key, handles[key] ?? ""]),
        ),
        brandColors: colors,
        brandDescription,
        targetAudience,
        toneOfVoice,
        forbiddenWords: forbiddenWords
          .split(/[\n,]/)
          .map((word) => word.trim())
          .filter(Boolean),
        preferredCtaStyle,
        platforms,
      });
      if (onboarding) {
        router.push(CAMPAIGNS_PATH);
        return;
      }
      setWebsite(profile.website ?? "");
      setSenderEmail(profile.senderEmail ?? "");
      setHandles(profile.handles ?? {});
      setColors(profile.brandColors);
      setBrandDescription(profile.brandDescription ?? "");
      setTargetAudience(profile.targetAudience ?? "");
      setToneOfVoice(profile.toneOfVoice ?? "");
      setForbiddenWords((profile.forbiddenWords ?? []).join("\n"));
      setPreferredCtaStyle(profile.preferredCtaStyle ?? "");
      setPlatforms(profile.platforms);
      setSavedSnapshot(snapshot(profile));
      setJustSaved(true);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Kunde inte spara varumärkesprofilen",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <ErrorMessage message={error} />

      <section className={`${cardClass} ${cardPad}`}>
        <div className="grid gap-6 md:grid-cols-[auto_1fr] md:gap-10">
          <div className="space-y-4">
            <SectionTitle>Logotyp</SectionTitle>
            <div className="flex items-center gap-4">
              <BrandAvatar
                profile={preview}
                name={name}
                className="h-20 w-20 text-3xl"
              />
              <div className="flex flex-col gap-2">
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  disabled={avatarBusy}
                  className={`${buttonSecondary} ${buttonSm}`}
                >
                  {avatarBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageUp className="h-3.5 w-3.5" />
                  )}
                  {avatarUrl ? "Byt bild" : "Ladda upp bild"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleAvatarRemove}
                    disabled={avatarBusy}
                    className={`${buttonDangerSoft} ${buttonSm}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Ta bort
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <SectionTitle>Förhandsvisning</SectionTitle>
            <ul className="divide-y rounded-lg border bg-gray-50/60">
              {PREVIEW_ROWS.map(({ label, line }) => (
                <li key={label} className="flex items-center gap-3 px-3 py-2.5">
                  <BrandAvatar
                    profile={preview}
                    name={name}
                    className="h-8 w-8 text-sm"
                  />
                  <div className="min-w-0 flex-1 text-sm leading-tight">
                    <div className="truncate font-semibold">{name}</div>
                    <div className={`truncate text-xs ${subtleText}`}>
                      {line(preview, name)}
                    </div>
                  </div>
                  <span className={`shrink-0 text-xs ${subtleText}`}>
                    {label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className={`${cardClass} ${cardPad} space-y-4`}>
        <SectionTitle>Varumärke och tonalitet</SectionTitle>

        <div>
          <label htmlFor="brandDescription" className={labelClass}>
            Om varumärket
          </label>
          <textarea
            id="brandDescription"
            rows={3}
            maxLength={BRAND_DESCRIPTION_MAX}
            placeholder="Beskriv produkter, styrkor och vad som särskiljer er."
            value={brandDescription}
            onChange={(e) => edited(() => setBrandDescription(e.target.value))}
            className={inputClass}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="targetAudience" className={labelClass}>
              Standardmålgrupp
            </label>
            <textarea
              id="targetAudience"
              rows={3}
              maxLength={1000}
              placeholder="Vilka vill ni nå?"
              value={targetAudience}
              onChange={(e) => edited(() => setTargetAudience(e.target.value))}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="toneOfVoice" className={labelClass}>
              Tonalitet
            </label>
            <textarea
              id="toneOfVoice"
              rows={3}
              maxLength={200}
              placeholder="t.ex. Varm, kunnig och personlig"
              value={toneOfVoice}
              onChange={(e) => edited(() => setToneOfVoice(e.target.value))}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="forbiddenWords" className={labelClass}>
              Ord och uttryck att undvika
            </label>
            <textarea
              id="forbiddenWords"
              rows={3}
              placeholder="Ett ord eller uttryck per rad"
              value={forbiddenWords}
              onChange={(e) => edited(() => setForbiddenWords(e.target.value))}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="preferredCtaStyle" className={labelClass}>
              Föredragen stil på uppmaningar (CTA)
            </label>
            <textarea
              id="preferredCtaStyle"
              rows={3}
              maxLength={300}
              placeholder="t.ex. Tydlig, konkret och låg tröskel"
              value={preferredCtaStyle}
              onChange={(e) =>
                edited(() => setPreferredCtaStyle(e.target.value))
              }
              className={inputClass}
            />
          </div>
        </div>
      </section>

      <section className={`${cardClass} ${cardPad} space-y-4`}>
        <div className="space-y-1">
          <SectionTitle>Kanaler</SectionTitle>
          <p className={`text-sm ${subtleText}`}>
            Välj de kanaler ni använder. Nya kampanjer skapar bara inlägg för
            dessa.
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ALL_PLATFORMS.map((platform) => {
            const on = platforms.includes(platform);
            return (
              <li key={platform}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => togglePlatform(platform)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                    on
                      ? "border-pink-200 bg-pink-50 text-pink-800"
                      : "border-gray-200 bg-white text-gray-500 hover:border-gray-300"
                  }`}
                >
                  {PLATFORM_LABELS[platform]}
                  <span
                    aria-hidden
                    className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                      on ? "bg-pink-600" : "bg-gray-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                        on ? "left-4.5" : "left-0.5"
                      }`}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {platforms.length === 0 && (
          <p role="alert" className="text-sm text-red-600">
            Välj minst en kanal.
          </p>
        )}
      </section>

      <section className={`${cardClass} ${cardPad} space-y-4`}>
        <SectionTitle>Webbplats, e-post och handtag</SectionTitle>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="website" className={labelClass}>
              Webbplats
            </label>
            <input
              id="website"
              type="text"
              inputMode="url"
              placeholder={domainFor(null, name)}
              value={website}
              onChange={(e) => edited(() => setWebsite(e.target.value))}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="senderEmail" className={labelClass}>
              E-post (avsändare)
            </label>
            <input
              id="senderEmail"
              type="email"
              autoComplete="off"
              placeholder={emailFor({ website }, name)}
              value={senderEmail}
              onChange={(e) => edited(() => setSenderEmail(e.target.value))}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {HANDLE_FIELDS.filter(({ key }) =>
            platforms.includes(HANDLE_PLATFORM[key]),
          ).map(({ key, label }) => (
            <div key={key}>
              <label htmlFor={`handle-${key}`} className={labelClass}>
                {label}
              </label>
              <div className="relative">
                <span
                  className={`pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm ${subtleText}`}
                >
                  @
                </span>
                <input
                  id={`handle-${key}`}
                  type="text"
                  autoComplete="off"
                  placeholder={handleFor(null, key, name)}
                  value={handles[key] ?? ""}
                  onChange={(e) =>
                    edited(() =>
                      setHandles((h) => ({ ...h, [key]: e.target.value })),
                    )
                  }
                  className={`${inputClass} pl-7`}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`${cardClass} ${cardPad} space-y-4`}>
        <SectionTitle>Varumärkesfärger</SectionTitle>

        {colors.length > 0 && (
          <ul className="flex flex-wrap gap-3">
            {colors.map((color, i) => (
              <li
                key={i}
                className="flex items-center gap-2 rounded-lg border bg-white p-1.5 pr-1"
              >
                <input
                  type="color"
                  aria-label={`Färg ${i + 1}`}
                  value={isHex(color) ? color : "#000000"}
                  onChange={(e) =>
                    edited(() =>
                      setColors((cs) =>
                        cs.map((c, j) =>
                          j === i ? e.target.value.toUpperCase() : c,
                        ),
                      ),
                    )
                  }
                  className="h-9 w-9 shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0"
                />
                <div className="flex flex-col">
                  <input
                    type="text"
                    aria-label={`Hexkod för färg ${i + 1}`}
                    value={color}
                    maxLength={7}
                    spellCheck={false}
                    onChange={(e) =>
                      edited(() =>
                        setColors((cs) =>
                          cs.map((c, j) => (j === i ? e.target.value : c)),
                        ),
                      )
                    }
                    className={`w-20 rounded border-0 bg-transparent px-1 py-0 font-mono text-sm uppercase focus:outline-none focus:ring-1 focus:ring-pink-600 ${
                      isHex(color) ? "text-gray-900" : "text-red-600"
                    }`}
                  />
                  <span className={`px-1 text-[11px] ${subtleText}`}>
                    {i === 0 ? "Huvudfärg" : `Färg ${i + 1}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    edited(() =>
                      setColors((cs) => cs.filter((_, j) => j !== i)),
                    )
                  }
                  aria-label={`Ta bort färg ${i + 1}`}
                  className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {colors.length < MAX_BRAND_COLORS ? (
          <button
            type="button"
            onClick={() => edited(() => setColors((cs) => [...cs, "#E11D48"]))}
            className={`${buttonSecondary} ${buttonSm}`}
          >
            <Plus className="h-3.5 w-3.5" />
            Lägg till färg
          </button>
        ) : (
          <p className={hintClass}>Max {MAX_BRAND_COLORS} färger.</p>
        )}
      </section>

      {onboarding && (
        <div className="sticky bottom-4 z-10">
          <div
            className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-4 py-3 shadow-lg`}
          >
            <span className="text-sm text-gray-700">
              Du kan ändra allt senare under Varumärkesprofil.
            </span>
            <button
              type="submit"
              disabled={saving || platforms.length === 0}
              className={buttonPrimary}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {saving ? "Sparar…" : "Spara och fortsätt"}
            </button>
          </div>
        </div>
      )}

      <div
        hidden={onboarding}
        aria-live="polite"
        className={`sticky bottom-4 z-10 transition ${
          dirty || justSaved
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0"
        }`}
      >
        <div
          className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-4 py-3 shadow-lg`}
        >
          {dirty ? (
            <>
              <span className="text-sm text-gray-700">
                Du har osparade ändringar
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscard}
                  disabled={saving}
                  className={`${buttonSecondary} ${buttonSm}`}
                >
                  Ångra
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`${buttonPrimary} ${buttonSm}`}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {saving ? "Sparar…" : "Spara"}
                </button>
              </div>
            </>
          ) : (
            <span className="flex items-center gap-1.5 text-sm text-green-700">
              <Check className="h-4 w-4" />
              Varumärkesprofilen är sparad
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
