"use client";

import { useRef, useState, type ChangeEvent } from "react";
import type { Platform } from "@prisma/client";
import {
  ArrowDown,
  Check,
  ImageUp,
  Loader2,
  Palette,
  Plus,
  Share2,
  Speech,
  Trash2,
  X,
} from "lucide-react";
import BrandAvatar from "@/components/ui/BrandAvatar";
import CardHeader from "@/components/ui/CardHeader";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field, { CharCount } from "@/components/ui/Field";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import {
  uploadWorkspaceAvatar,
  type ExtractedBrandProfile,
} from "@/utils/campaignService";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/campaignOptions";
import { handleFor } from "@/lib/brandProfile";
import {
  BRAND_DESCRIPTION_MAX,
  HANDLE_PLATFORM,
  MAX_BRAND_COLORS,
  platformsMatchingHandles,
  type HandlePlatform,
  type Handles,
} from "@/validators/profileValidator";
import {
  buttonDangerSoft,
  buttonLg,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardFooter,
  iconButton,
  inputClass,
  inputSingleClass,
  mutedText,
} from "@/utils/styles";

export interface ApprovedBrandProfile {
  avatarUrl?: string | null;
  website?: string;
  senderEmail?: string;
  handles?: Handles;
  brandColors?: string[];
  brandDescription?: string;
  targetAudience?: string;
  toneOfVoice?: string;
  forbiddenWords?: string[];
  preferredCtaStyle?: string;
  platforms?: Platform[];
}

const ALL_PLATFORMS = PLATFORMS as Platform[];

const HANDLE_KEYS: { key: HandlePlatform; label: string }[] = [
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "threads", label: "Threads" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "tiktok", label: "TikTok" },
  { key: "youtube", label: "YouTube" },
];

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

export default function BrandReviewWizard({
  name,
  initialDraft,
  initialLogoUrl,
  initialPlatforms = ALL_PLATFORMS,
  approveLabel,
  busy = false,
  onApply,
}: {
  name: string;
  initialDraft: ExtractedBrandProfile;
  initialLogoUrl?: string | null;
  initialPlatforms?: Platform[];
  approveLabel: string;
  busy?: boolean;
  onApply: (approved: ApprovedBrandProfile) => void | Promise<void>;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const card2Ref = useRef<HTMLElement>(null);
  const card3Ref = useRef<HTMLElement>(null);

  const [unlockedStep, setUnlockedStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<ExtractedBrandProfile>(initialDraft);
  const [selectedLogoUrl, setSelectedLogoUrl] = useState<string | null>(
    initialLogoUrl ?? initialDraft.logos[0]?.url ?? null,
  );
  const [uploadedLogoUrl, setUploadedLogoUrl] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [forbiddenDraft, setForbiddenDraft] = useState("");
  const [platforms, setPlatforms] = useState<Platform[]>(() =>
    platformsMatchingHandles(initialPlatforms, initialDraft.handles),
  );

  function update(patch: Partial<ExtractedBrandProfile>) {
    setDraft((d) => ({ ...d, ...patch }));
  }

  function advanceTo(next: 2 | 3, target: HTMLElement | null) {
    setUnlockedStep((prev) => (prev < next ? next : prev));
    requestAnimationFrame(() => {
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarBusy(true);
    setUploadError("");
    try {
      const { avatarUrl } = await uploadWorkspaceAvatar(file);
      setUploadedLogoUrl(avatarUrl);
      setSelectedLogoUrl(avatarUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Uppladdningen misslyckades",
      );
    } finally {
      setAvatarBusy(false);
    }
  }

  function addForbiddenWord() {
    const next = [...draft.forbiddenWords];
    for (const part of forbiddenDraft.split(",").map((p) => p.trim())) {
      if (!part) continue;
      const exists = next.some(
        (w) => w.toLocaleLowerCase("sv") === part.toLocaleLowerCase("sv"),
      );
      if (!exists) next.push(part);
    }
    setForbiddenDraft("");
    update({ forbiddenWords: next });
  }

  function togglePlatform(platform: Platform) {
    setPlatforms((ps) =>
      ps.includes(platform)
        ? ps.filter((p) => p !== platform)
        : ALL_PLATFORMS.filter((p) => p === platform || ps.includes(p)),
    );
  }

  function handleApprove() {
    const approved: ApprovedBrandProfile = {
      avatarUrl: selectedLogoUrl,
      website: draft.website.trim(),
      senderEmail: draft.senderEmail.trim(),
      handles: draft.handles,
      brandColors: draft.brandColors.filter(isHex),
      brandDescription: draft.brandDescription.trim(),
      targetAudience: draft.targetAudience.trim(),
      toneOfVoice: draft.toneOfVoice.trim(),
      forbiddenWords: draft.forbiddenWords,
      preferredCtaStyle: draft.preferredCtaStyle.trim(),
      platforms,
    };
    void onApply(approved);
  }

  const logoCandidates = uploadedLogoUrl
    ? [
        {
          url: uploadedLogoUrl,
          kind: "img" as const,
          tone: "unknown" as const,
        },
        ...draft.logos.filter((l) => l.url !== uploadedLogoUrl),
      ]
    : draft.logos;

  const validColors = draft.brandColors.filter(isHex);
  const visibleHandles = HANDLE_KEYS.filter(({ key }) =>
    platforms.includes(HANDLE_PLATFORM[key]),
  );

  return (
    <div className="space-y-6 text-xs">
      <section className={`${cardClass} overflow-hidden`}>
        <CardHeader
          title="1. Visuell identitet"
          icon={Palette}
          action={
            unlockedStep > 1 ? (
              <span className="inline-flex items-center gap-1 font-medium text-green-700">
                <Check className="h-3.5 w-3.5" aria-hidden />
                Klar
              </span>
            ) : undefined
          }
        />

        <div className="divide-y divide-gray-200">
          <div className="space-y-4 p-6">
            <ErrorMessage message={uploadError} />

            <Field label="Logotyp">
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <BrandAvatar
                  name={name}
                  profile={{
                    avatarUrl: selectedLogoUrl,
                    brandColors: validColors,
                  }}
                  className="h-14 w-14 text-xl"
                />

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleLogoUpload}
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
                    Ladda upp
                  </button>
                  {selectedLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setSelectedLogoUrl(null)}
                      disabled={avatarBusy}
                      className={`${buttonDangerSoft} ${buttonSm}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Ta bort
                    </button>
                  )}
                </div>
              </div>

              {logoCandidates.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5 pt-3 sm:grid-cols-6">
                  {logoCandidates.map((logo, idx) => {
                    const selected = selectedLogoUrl === logo.url;
                    const darkBg = logo.tone === "light";
                    return (
                      <button
                        key={`${logo.url}-${idx}`}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setSelectedLogoUrl(selected ? null : logo.url)
                        }
                        className={`flex flex-col overflow-hidden rounded-lg border bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-600 ${
                          selected
                            ? "border-pink-600 ring-1 ring-pink-600"
                            : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <span
                          className={`flex h-14 w-full items-center justify-center p-2 ${
                            darkBg ? "bg-gray-900" : "bg-white"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={logo.url}
                            alt=""
                            className="max-h-full max-w-full object-contain"
                          />
                        </span>
                        <span
                          className={`flex h-7 w-full items-center justify-between gap-1 border-t px-2 text-[11px] font-semibold transition ${
                            selected
                              ? "border-pink-200 bg-pink-50 text-pink-700"
                              : "border-gray-100 bg-white text-gray-700"
                          }`}
                        >
                          <span className="truncate">Logotyp {idx + 1}</span>
                          {selected && (
                            <Check
                              className="h-3 w-3 shrink-0 text-pink-600"
                              aria-hidden
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Field>
          </div>

          <Field
            label="Varumärkesfärger"
            className="p-6"
            aside={`${draft.brandColors.length}/${MAX_BRAND_COLORS}`}
          >
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {draft.brandColors.map((hex, i) => (
                <div
                  key={i}
                  className="flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white pr-0.5 pl-1.5 transition focus-within:border-pink-600 focus-within:ring-1 focus-within:ring-pink-600"
                >
                  <input
                    type="color"
                    aria-label={`Färg ${i + 1}`}
                    value={isHex(hex) ? hex : "#000000"}
                    onChange={(e) =>
                      update({
                        brandColors: draft.brandColors.map((c, j) =>
                          j === i ? e.target.value.toUpperCase() : c,
                        ),
                      })
                    }
                    className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    aria-label={`Hexkod för färg ${i + 1}`}
                    value={hex}
                    maxLength={7}
                    spellCheck={false}
                    onChange={(e) =>
                      update({
                        brandColors: draft.brandColors.map((c, j) =>
                          j === i ? e.target.value : c,
                        ),
                      })
                    }
                    className={`w-18 bg-transparent font-mono text-xs uppercase focus:outline-none ${
                      isHex(hex) ? "text-gray-900" : "text-red-600"
                    }`}
                  />
                  <button
                    type="button"
                    aria-label={`Ta bort färg ${i + 1}`}
                    onClick={() =>
                      update({
                        brandColors: draft.brandColors.filter(
                          (_, j) => j !== i,
                        ),
                      })
                    }
                    className={iconButton}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
              ))}

              {draft.brandColors.length < MAX_BRAND_COLORS && (
                <button
                  type="button"
                  onClick={() =>
                    update({ brandColors: [...draft.brandColors, "#E11D48"] })
                  }
                  className={buttonSecondary}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Lägg till färg
                </button>
              )}
            </div>
          </Field>
        </div>

        <div className={cardFooter}>
          <span className={mutedText}>Steg 1 av 3</span>
          <button
            type="button"
            onClick={() => advanceTo(2, card2Ref.current)}
            className={`${buttonSecondary} ${buttonLg}`}
          >
            Nästa steg
            <ArrowDown className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </section>

      <section
        ref={card2Ref}
        aria-disabled={unlockedStep < 2}
        className={`${cardClass} scroll-mt-24 overflow-hidden transition-opacity ${
          unlockedStep < 2 ? "pointer-events-none opacity-50 select-none" : ""
        }`}
      >
        <CardHeader
          title="2. Varumärke, målgrupp och tonalitet"
          icon={Speech}
          action={
            unlockedStep > 2 ? (
              <span className="inline-flex items-center gap-1 font-medium text-green-700">
                <Check className="h-3.5 w-3.5" aria-hidden />
                Klar
              </span>
            ) : undefined
          }
        />

        <fieldset
          disabled={unlockedStep < 2}
          className="divide-y divide-gray-200"
        >
          <Field
            label="Om varumärket"
            htmlFor="draft-description"
            className="p-6"
            aside={
              <CharCount
                value={draft.brandDescription.length}
                max={BRAND_DESCRIPTION_MAX}
              />
            }
          >
            <textarea
              id="draft-description"
              rows={3}
              maxLength={BRAND_DESCRIPTION_MAX}
              placeholder="Beskriv produkter, styrkor och vad som särskiljer er."
              value={draft.brandDescription}
              onChange={(e) => update({ brandDescription: e.target.value })}
              className={inputClass}
            />
          </Field>

          <div className="grid gap-4 p-6 sm:grid-cols-2">
            <Field label="Standardmålgrupp" htmlFor="draft-audience">
              <textarea
                id="draft-audience"
                rows={3}
                maxLength={1000}
                placeholder="t.ex. Småföretagare i Sverige som vill växa online"
                value={draft.targetAudience}
                onChange={(e) => update({ targetAudience: e.target.value })}
                className={inputClass}
              />
            </Field>

            <Field label="Tonalitet" htmlFor="draft-tone">
              <textarea
                id="draft-tone"
                rows={3}
                maxLength={200}
                placeholder="t.ex. Varm, kunnig och personlig"
                value={draft.toneOfVoice}
                onChange={(e) => update({ toneOfVoice: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>

          <Field
            label="Föredragen stil på uppmaningar (CTA)"
            htmlFor="draft-cta"
            className="p-6"
          >
            <input
              id="draft-cta"
              type="text"
              maxLength={300}
              placeholder="t.ex. Tydlig, konkret och låg tröskel"
              value={draft.preferredCtaStyle}
              onChange={(e) => update({ preferredCtaStyle: e.target.value })}
              className={inputSingleClass}
            />
          </Field>

          <Field
            label="Ord och uttryck att undvika"
            htmlFor="draft-forbidden"
            className="bg-red-50/40 p-6"
            aside={draft.forbiddenWords.length || undefined}
          >
            <div className="space-y-2">
              {draft.forbiddenWords.length > 0 && (
                <ul
                  className="flex flex-wrap gap-1.5"
                  aria-label="Ord att undvika"
                >
                  {draft.forbiddenWords.map((word) => (
                    <li
                      key={word}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-100/80 py-0.5 pr-1 pl-2.5 text-xs font-medium text-red-800"
                    >
                      <span className="line-through">{word}</span>
                      <button
                        type="button"
                        onClick={() =>
                          update({
                            forbiddenWords: draft.forbiddenWords.filter(
                              (w) => w !== word,
                            ),
                          })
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
                  id="draft-forbidden"
                  type="text"
                  maxLength={80}
                  placeholder="Skriv ord och tryck Enter…"
                  value={forbiddenDraft}
                  onChange={(e) => setForbiddenDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addForbiddenWord();
                    } else if (
                      e.key === "Backspace" &&
                      !forbiddenDraft &&
                      draft.forbiddenWords.length
                    ) {
                      update({
                        forbiddenWords: draft.forbiddenWords.slice(0, -1),
                      });
                    }
                  }}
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
        </fieldset>

        <div className={cardFooter}>
          <span className={mutedText}>Steg 2 av 3</span>
          <button
            type="button"
            disabled={unlockedStep < 2}
            onClick={() => advanceTo(3, card3Ref.current)}
            className={`${buttonSecondary} ${buttonLg}`}
          >
            Nästa steg
            <ArrowDown className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </section>

      <section
        ref={card3Ref}
        aria-disabled={unlockedStep < 3}
        className={`${cardClass} scroll-mt-24 overflow-hidden transition-opacity ${
          unlockedStep < 3 ? "pointer-events-none opacity-50 select-none" : ""
        }`}
      >
        <CardHeader title="3. Kanaler och handtag" icon={Share2} />

        <fieldset
          disabled={unlockedStep < 3}
          className="divide-y divide-gray-200"
        >
          <Field
            label="Aktiva kanaler"
            className="p-6"
            aside={`${platforms.length}/${ALL_PLATFORMS.length}`}
          >
            <div className="space-y-3 pt-1">
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-4">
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
            <Field label="Webbplats" htmlFor="draft-website">
              <input
                id="draft-website"
                type="text"
                inputMode="url"
                value={draft.website}
                onChange={(e) => update({ website: e.target.value })}
                className={`${inputSingleClass} font-mono`}
              />
            </Field>

            <Field label="Avsändare (e-post)" htmlFor="draft-sender">
              <input
                id="draft-sender"
                type="email"
                value={draft.senderEmail}
                onChange={(e) => update({ senderEmail: e.target.value })}
                className={`${inputSingleClass} font-mono`}
              />
            </Field>
          </div>

          {visibleHandles.length > 0 && (
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              {visibleHandles.map(({ key, label }) => (
                <Field key={key} label={label} htmlFor={`draft-handle-${key}`}>
                  <div className="relative">
                    <span
                      className={`pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs ${mutedText}`}
                    >
                      @
                    </span>
                    <input
                      id={`draft-handle-${key}`}
                      type="text"
                      placeholder={`t.ex. ${handleFor(null, key, name)}`}
                      value={draft.handles[key] ?? ""}
                      onChange={(e) =>
                        update({
                          handles: {
                            ...draft.handles,
                            [key]: e.target.value,
                          },
                        })
                      }
                      className={`${inputSingleClass} pl-7 font-mono`}
                    />
                  </div>
                </Field>
              ))}
            </div>
          )}
        </fieldset>

        <div className={cardFooter}>
          <span className={mutedText}>Steg 3 av 3</span>
          <button
            type="button"
            onClick={handleApprove}
            disabled={unlockedStep < 3 || busy || platforms.length === 0}
            className={`${buttonPrimary} ${buttonLg}`}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Check className="h-4 w-4" aria-hidden />
            )}
            {busy ? "Sparar…" : approveLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
