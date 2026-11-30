"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import type { Platform } from "@prisma/client";
import {
  Ban,
  IdCard,
  ImageUp,
  Globe,
  Loader2,
  MessageSquareText,
  Palette,
  Plus,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import BrandAvatar from "@/components/ui/BrandAvatar";
import CardHeader from "@/components/ui/CardHeader";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field, { CharCount } from "@/components/ui/Field";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import SaveButton from "@/components/ui/SaveButton";
import {
  removeWorkspaceAvatar,
  saveWorkspaceProfile,
  uploadWorkspaceAvatar,
} from "@/utils/campaignService";
import { domainFor, emailFor, handleFor, textOn } from "@/lib/brandProfile";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/campaignOptions";
import {
  BRAND_DESCRIPTION_MAX,
  HANDLE_PLATFORM,
  MAX_BRAND_COLORS,
  type HandlePlatform,
  type Handles,
  type WorkspaceProfile,
} from "@/validators/profileValidator";
import {
  buttonDangerSoft,
  buttonLg,
  buttonSecondary,
  buttonSm,
  cardClass,
  iconButton,
  inputClass,
  inputSingleClass,
  mutedText,
} from "@/utils/styles";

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
}

const ALL_PLATFORMS = PLATFORMS as Platform[];

interface PreviewProfile {
  avatarUrl?: string | null;
  website?: string | null;
  senderEmail?: string | null;
  handles?: Handles;
  brandColors?: string[];
}

type SnapshotInput = Partial<Omit<WorkspaceProfile, "handles">> & {
  handles?: Handles | null;
};

const HANDLE_FIELDS: { key: HandlePlatform; label: string }[] = [
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "threads", label: "Threads" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "tiktok", label: "TikTok" },
  { key: "youtube", label: "YouTube" },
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
    forbiddenWords: forbiddenWords ?? [],
    preferredCtaStyle: preferredCtaStyle ?? "",
    platforms: ALL_PLATFORMS.filter((p) => platforms?.includes(p)),
  });
}

export default function WorkspaceProfileForm({ name, initialProfile }: Props) {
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
  const [forbiddenWords, setForbiddenWords] = useState<string[]>(
    initialProfile.forbiddenWords ?? [],
  );
  const [forbiddenDraft, setForbiddenDraft] = useState("");
  const [preferredCtaStyle, setPreferredCtaStyle] = useState(
    initialProfile.preferredCtaStyle ?? "",
  );
  const [platforms, setPlatforms] = useState<Platform[]>(
    initialProfile.platforms,
  );
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    snapshot(initialProfile),
  );

  const dirty =
    snapshot({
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
    }) !== savedSnapshot;

  function addForbiddenWord() {
    const next = [...forbiddenWords];
    for (const part of forbiddenDraft.split(",").map((p) => p.trim())) {
      if (!part) continue;
      const exists = next.some(
        (w) => w.toLocaleLowerCase("sv") === part.toLocaleLowerCase("sv"),
      );
      if (!exists) next.push(part);
    }
    setForbiddenDraft("");
    if (next.length !== forbiddenWords.length) setForbiddenWords(next);
  }

  function handleForbiddenKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addForbiddenWord();
    } else if (
      e.key === "Backspace" &&
      !forbiddenDraft &&
      forbiddenWords.length
    ) {
      setForbiddenWords(forbiddenWords.slice(0, -1));
    }
  }

  function togglePlatform(platform: Platform) {
    setPlatforms((ps) =>
      ps.includes(platform)
        ? ps.filter((p) => p !== platform)
        : ALL_PLATFORMS.filter((p) => p === platform || ps.includes(p)),
    );
  }

  const validColors = colors.filter(isHex);
  const primaryColor = validColors[0] ?? "#db2777";
  const preview: PreviewProfile = {
    avatarUrl,
    website,
    senderEmail,
    handles,
    brandColors: validColors,
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function handleDiscard() {
    const saved = JSON.parse(savedSnapshot) as ProfileFormValues;
    setWebsite(saved.website);
    setSenderEmail(saved.senderEmail);
    setHandles(saved.handles);
    setColors(saved.brandColors);
    setBrandDescription(saved.brandDescription);
    setTargetAudience(saved.targetAudience);
    setToneOfVoice(saved.toneOfVoice);
    setForbiddenWords(saved.forbiddenWords);
    setForbiddenDraft("");
    setPreferredCtaStyle(saved.preferredCtaStyle);
    setPlatforms(saved.platforms);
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
          forbiddenWords,
          preferredCtaStyle,
          platforms,
        });
      setWebsite(profile.website ?? "");
      setSenderEmail(profile.senderEmail ?? "");
      setHandles(profile.handles ?? {});
      setColors(profile.brandColors);
      setBrandDescription(profile.brandDescription ?? "");
      setTargetAudience(profile.targetAudience ?? "");
      setToneOfVoice(profile.toneOfVoice ?? "");
      setForbiddenWords(profile.forbiddenWords ?? []);
      setPreferredCtaStyle(profile.preferredCtaStyle ?? "");
      setPlatforms(profile.platforms);
      setSavedSnapshot(snapshot(profile));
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

  const visibleHandles = HANDLE_FIELDS.filter(({ key }) =>
    platforms.includes(HANDLE_PLATFORM[key]),
  );

  return (
    <form onSubmit={handleSave} className="space-y-6 text-xs">
      <ErrorMessage message={error} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          {/* Card 1: Visuell identitet */}
          <section className={`${cardClass} overflow-hidden`}>
            <CardHeader title="Visuell identitet" icon={Palette} />

            <div className="divide-y divide-gray-200">
              <Field label="Logotyp" className="p-6">
                <div className="flex flex-wrap items-center gap-4 pt-1.5">
                  <BrandAvatar
                    profile={preview}
                    name={name}
                    className="h-14 w-14 text-xl"
                  />

                  <div className="flex items-center gap-2">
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
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden
                        />
                      ) : (
                        <ImageUp className="h-3.5 w-3.5" aria-hidden />
                      )}
                      {avatarUrl ? "Byt bild" : "Ladda upp"}
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={handleAvatarRemove}
                        disabled={avatarBusy}
                        className={`${buttonDangerSoft} ${buttonSm}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        Ta bort
                      </button>
                    )}
                  </div>
                </div>
              </Field>

              <Field
                label="Varumärkesfärger"
                className="p-6"
                aside={`${colors.length}/${MAX_BRAND_COLORS}`}
              >
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {colors.map((color, i) => (
                    <div
                      key={i}
                      className="flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white pr-0.5 pl-1.5"
                    >
                      <input
                        type="color"
                        aria-label={`Färg ${i + 1}`}
                        value={isHex(color) ? color : "#000000"}
                        onChange={(e) =>
                          setColors((cs) =>
                            cs.map((c, j) =>
                              j === i ? e.target.value.toUpperCase() : c,
                            ),
                          )
                        }
                        className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <input
                        type="text"
                        aria-label={`Hexkod för färg ${i + 1}`}
                        value={color}
                        maxLength={7}
                        spellCheck={false}
                        onChange={(e) =>
                          setColors((cs) =>
                            cs.map((c, j) => (j === i ? e.target.value : c)),
                          )
                        }
                        className={`w-18 bg-transparent font-mono text-xs uppercase focus:outline-none ${
                          isHex(color) ? "text-gray-900" : "text-red-600"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setColors((cs) => cs.filter((_, j) => j !== i))
                        }
                        aria-label={`Ta bort färg ${i + 1}`}
                        className={iconButton}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  ))}

                  {colors.length < MAX_BRAND_COLORS && (
                    <button
                      type="button"
                      onClick={() => setColors((cs) => [...cs, "#E11D48"])}
                      className={buttonSecondary}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      Lägg till färg
                    </button>
                  )}
                </div>
              </Field>
            </div>
          </section>

          {/* Card 2: Varumärke, målgrupp och tonalitet */}
          <section className={`${cardClass} overflow-hidden`}>
            <CardHeader
              title="Varumärke, målgrupp och tonalitet"
              icon={MessageSquareText}
            />

            <div className="divide-y divide-gray-200">
              <Field
                label="Om varumärket"
                htmlFor="brandDescription"
                className="p-6"
                aside={
                  <CharCount
                    value={brandDescription.length}
                    max={BRAND_DESCRIPTION_MAX}
                  />
                }
              >
                <textarea
                  id="brandDescription"
                  rows={3}
                  maxLength={BRAND_DESCRIPTION_MAX}
                  placeholder="Beskriv produkter, styrkor och vad som särskiljer er."
                  value={brandDescription}
                  onChange={(e) => setBrandDescription(e.target.value)}
                  className={inputClass}
                />
              </Field>

              <div className="grid gap-4 p-6 sm:grid-cols-2">
                <Field label="Standardmålgrupp" htmlFor="targetAudience">
                  <textarea
                    id="targetAudience"
                    rows={3}
                    maxLength={1000}
                    placeholder="t.ex. Småföretagare i Sverige som vill växa online"
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    className={inputClass}
                  />
                </Field>

                <Field label="Tonalitet" htmlFor="toneOfVoice">
                  <textarea
                    id="toneOfVoice"
                    rows={3}
                    maxLength={200}
                    placeholder="t.ex. Varm, kunnig och personlig"
                    value={toneOfVoice}
                    onChange={(e) => setToneOfVoice(e.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field
                label="Föredragen stil på uppmaningar (CTA)"
                htmlFor="preferredCtaStyle"
                className="p-6"
              >
                <input
                  id="preferredCtaStyle"
                  type="text"
                  maxLength={300}
                  placeholder="t.ex. Tydlig, konkret och låg tröskel"
                  value={preferredCtaStyle}
                  onChange={(e) => setPreferredCtaStyle(e.target.value)}
                  className={inputSingleClass}
                />
              </Field>

              <Field
                label="Ord och uttryck att undvika"
                htmlFor="forbidden-word-input"
                className="bg-red-50/40 p-6"
                aside={forbiddenWords.length || undefined}
              >
                <div className="space-y-2">
                  {forbiddenWords.length > 0 && (
                    <ul
                      className="flex flex-wrap gap-1.5"
                      aria-label="Ord att undvika"
                    >
                      {forbiddenWords.map((word) => (
                        <li
                          key={word}
                          className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-100/80 py-0.5 pr-1 pl-2.5 text-xs font-medium text-red-800"
                        >
                          <span className="line-through">{word}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setForbiddenWords(
                                forbiddenWords.filter((w) => w !== word),
                              )
                            }
                            aria-label={`Ta bort ${word}`}
                            className="rounded-full p-0.5 text-red-700 transition hover:bg-red-200/70"
                          >
                            <X className="h-3 w-3" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex gap-2">
                    <input
                      id="forbidden-word-input"
                      type="text"
                      maxLength={80}
                      placeholder="Skriv ord och tryck Enter…"
                      value={forbiddenDraft}
                      onChange={(e) => setForbiddenDraft(e.target.value)}
                      onKeyDown={handleForbiddenKeyDown}
                      className={inputSingleClass}
                    />
                    <button
                      type="button"
                      onClick={addForbiddenWord}
                      disabled={!forbiddenDraft.trim()}
                      className={buttonSecondary}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      Lägg till
                    </button>
                  </div>
                </div>
              </Field>
            </div>
          </section>

          {/* Card 3: Kanaler och handtag */}
          <section className={`${cardClass} overflow-hidden`}>
            <CardHeader title="Kanaler och handtag" icon={Globe} />

            <div className="divide-y divide-gray-200">
              <Field
                label="Aktiva kanaler"
                className="p-6"
                aside={`${platforms.length}/${ALL_PLATFORMS.length}`}
              >
                <div className="space-y-3 pt-1">
                  <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {ALL_PLATFORMS.map((platform) => {
                      const on = platforms.includes(platform);
                      return (
                        <li key={platform}>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={on}
                            onClick={() => togglePlatform(platform)}
                            className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border pr-2.5 pl-2 text-xs font-medium transition ${
                              on
                                ? "border-pink-200 bg-pink-50 text-pink-700"
                                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <PlatformIcon platform={platform} size="sm" />
                              <span className="truncate">
                                {PLATFORM_LABELS[platform]}
                              </span>
                            </span>
                            <span
                              aria-hidden
                              className={`relative h-4 w-7 shrink-0 rounded-full transition ${
                                on ? "bg-pink-600" : "bg-gray-300"
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${
                                  on ? "left-3.5" : "left-0.5"
                                }`}
                              />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {platforms.length === 0 && (
                    <ErrorMessage message="Välj minst en kanal." />
                  )}
                </div>
              </Field>

              <div className="grid gap-4 p-6 sm:grid-cols-2">
                <Field label="Webbplats" htmlFor="website">
                  <input
                    id="website"
                    type="text"
                    inputMode="url"
                    placeholder={`t.ex. ${domainFor(null, name)}`}
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className={`${inputSingleClass} font-mono`}
                  />
                </Field>
                <Field label="Avsändare (e-post)" htmlFor="senderEmail">
                  <input
                    id="senderEmail"
                    type="email"
                    autoComplete="off"
                    placeholder={`t.ex. ${emailFor({ website }, name)}`}
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    className={`${inputSingleClass} font-mono`}
                  />
                </Field>
              </div>

              {visibleHandles.length > 0 && (
                <div className="grid gap-4 p-6 sm:grid-cols-2">
                  {visibleHandles.map(({ key, label }) => (
                    <Field key={key} label={label} htmlFor={`handle-${key}`}>
                      <div className="relative">
                        <span
                          className={`pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs ${mutedText}`}
                        >
                          @
                        </span>
                        <input
                          id={`handle-${key}`}
                          type="text"
                          autoComplete="off"
                          placeholder={`t.ex. ${handleFor(null, key, name)}`}
                          value={handles[key] ?? ""}
                          onChange={(e) =>
                            setHandles((h) => ({
                              ...h,
                              [key]: e.target.value,
                            }))
                          }
                          className={`${inputSingleClass} pl-7 font-mono`}
                        />
                      </div>
                    </Field>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          {/* Compact Varumärkeskort */}
          <div className={`${cardClass} overflow-hidden`}>
            <CardHeader title="Varumärkeskort" icon={IdCard} />

            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <BrandAvatar
                  profile={preview}
                  name={name}
                  className="h-12 w-12 text-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-gray-900">
                    {name}
                  </div>
                  <div className={`truncate font-mono ${mutedText}`}>
                    @{handleFor(preview, "instagram", name)} ·{" "}
                    {domainFor(preview, name)}
                  </div>
                </div>
              </div>

              {platforms.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {platforms.map((platform) => (
                    <span
                      key={platform}
                      title={PLATFORM_LABELS[platform]}
                      aria-label={PLATFORM_LABELS[platform]}
                    >
                      <PlatformIcon platform={platform} size="sm" />
                    </span>
                  ))}
                </div>
              )}

              <div className="border-t border-gray-200 pt-3.5">
                <span
                  style={{
                    backgroundColor: primaryColor,
                    color: textOn(primaryColor),
                  }}
                  className="inline-block rounded-md px-3.5 py-1.5 text-xs font-semibold"
                >
                  Knapp
                </span>
              </div>
            </div>
          </div>
{/* Separate Blocked Words Card */}
          {forbiddenWords.length > 0 && (
            <div className={`${cardClass} overflow-hidden`}>
              <div className="bg-red-50/40">
                <div className="flex items-center justify-between gap-2 border-b border-red-200/70 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-red-900">
                    <Ban className="h-3.5 w-3.5 text-red-600" aria-hidden />
                    Ord att undvika
                  </span>
                  <span className="tabular-nums text-red-700">
                    {forbiddenWords.length}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 p-4">
                  {forbiddenWords.map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center rounded-full border border-red-200 bg-red-100/80 px-2.5 py-0.5 text-[11px] font-medium text-red-800 line-through"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      <div
        className={`sticky bottom-4 z-10 transition duration-200 ${
          dirty
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0"
        }`}
      >
        <div
          className={`${cardClass} flex flex-wrap items-center justify-end gap-3 px-5 py-3 shadow-lg`}
        >
          <>
            <span className="mr-auto flex items-center gap-2 text-gray-700">
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
              />
              Osparade ändringar
            </span>
            <button
              type="button"
              onClick={handleDiscard}
              disabled={saving}
              className={`${buttonSecondary} ${buttonLg}`}
            >
              <Undo2 className="h-4 w-4" aria-hidden />
              Ångra
            </button>
          </>
          <SaveButton
            saving={saving}
            dirty={dirty}
            disabled={platforms.length === 0}
            label="Spara ändringar"
          />
        </div>
      </div>
    </form>
  );
}