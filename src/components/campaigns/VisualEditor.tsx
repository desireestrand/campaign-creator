"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import type { Platform } from "@prisma/client";
import type { getCampaignForEditor } from "@/database/campaigns";
import {
  Check,
  Copy,
  Save,
  ArrowLeft,
  AlertTriangle,
  Download,
  Loader2,
  RotateCcw,
  RefreshCw,
  Upload,
  LayoutGrid,
  Eye,
  Wand2,
  PackageOpen,
} from "lucide-react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import PostPreview from "@/components/campaigns/PostPreview";
import type { BrandProfileLike } from "@/lib/brandProfile";
import ErrorMessage from "@/components/ui/ErrorMessage";
import StatusCard from "@/components/ui/StatusCard";
import EmailHtmlActions from "@/components/campaigns/EmailHtmlActions";
import {
  regenerateCampaignImage,
  rewritePostText,
  updatePost,
  uploadCampaignImage,
} from "@/utils/campaignService";
import {
  CHAR_LIMITS,
  PLATFORMS,
  PLATFORM_LABELS,
  POST_FIELDS,
  smsBodyLimit,
} from "@/lib/campaignOptions";
import {
  badgeWarn,
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardPad,
  containerClass,
  inputClass,
  labelClass,
  pageClass,
  sectionTitle,
} from "@/utils/styles";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

export type EditorCampaign = NonNullable<
  Awaited<ReturnType<typeof getCampaignForEditor>>
>;
type Post = EditorCampaign["posts"][number];
type EditableField =
  | "headline"
  | "preheader"
  | "bodyText"
  | "hashtags"
  | "cta"
  | "link";
type RewriteMode = "shorter" | "salesy" | "hook" | "custom";
type SaveState = "idle" | "saving" | "saved" | "error";
type CharLimits = {
  headline?: number;
  preheader?: number;
  body?: number;
  cta?: number;
};

const EDITABLE: EditableField[] = [
  "headline",
  "preheader",
  "bodyText",
  "hashtags",
  "cta",
  "link",
];

const ORDERED_PLATFORMS = PLATFORMS as Platform[];
const fieldsFor = (platform: Platform) =>
  (POST_FIELDS[platform] ?? []) as EditableField[];

const fieldLabelClass = "text-sm font-medium";
const imageActionClass =
  "min-w-0 flex-1 whitespace-nowrap px-3 max-sm:flex-col max-sm:gap-1 max-sm:py-2.5 max-sm:text-xs";

const editorGrid = "grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-8";
const editorCard = `${cardClass} ${cardPad} space-y-6`;

const labelRow = "mb-2 flex h-5 items-center justify-between gap-2 text-xs";

function isDirty(a: Post, b: Post | undefined) {
  return !b || EDITABLE.some((f) => (a[f] ?? "") !== (b[f] ?? ""));
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  platformLabel: string;
  limit?: number;
  rows?: number;
  placeholder?: string;
  className?: string;
}

function Field({
  id,
  label,
  value,
  onChange,
  platformLabel,
  limit,
  rows,
  placeholder,
  className = "",
}: FieldProps) {
  const len = value.length;
  const over = limit === undefined ? 0 : len - limit;
  const inputProps = {
    id,
    value,
    placeholder,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(e.target.value),
    "aria-invalid": limit === undefined ? undefined : over > 0,
  };

  return (
    <div>
      <div className={labelRow}>
        <label htmlFor={id} className={fieldLabelClass}>
          {label}
        </label>
        {limit !== undefined && (
          <span
            title={
              over > 0
                ? `${over} tecken över gränsen för ${platformLabel}`
                : undefined
            }
            className={`tabular-nums ${
              over > 0 ? "font-semibold text-red-600" : "text-gray-400"
            }`}
          >
            {len}/{limit}
            {over > 0 && <span className="sr-only"> – för långt</span>}
          </span>
        )}
      </div>
      {rows ? (
        <textarea
          {...inputProps}
          rows={rows}
          className={`${inputClass} resize-y leading-relaxed ${className}`}
        />
      ) : (
        <input
          {...inputProps}
          type="text"
          className={`${inputClass} ${className}`}
        />
      )}
    </div>
  );
}

function PostFields({
  post,
  onChange,
}: {
  post: Post;
  onChange: (field: EditableField, value: string) => void;
}) {
  const limits: CharLimits = CHAR_LIMITS[post.platform];
  const field = (name: EditableField) => ({
    id: `${post.id}-${name}`,
    value: post[name] ?? "",
    onChange: (value: string) => onChange(name, value),
    platformLabel: PLATFORM_LABELS[post.platform],
  });

  const fields = fieldsFor(post.platform);
  const has = (name: EditableField) => fields.includes(name);
  const isEmail = post.platform === "EMAIL";

  const isSms = post.platform === "SMS";
  const bodyLimit = isSms ? smsBodyLimit(post.link) : limits.body;

  const cta = has("cta") && (
    <Field
      {...field("cta")}
      label={isEmail ? "Knapptext (CTA)" : "Uppmaning (CTA)"}
      limit={limits.cta}
    />
  );
  const hashtags = has("hashtags") && (
    <Field
      {...field("hashtags")}
      label="Hashtaggar"
      className="text-pink-600"
    />
  );

  return (
    <div className="space-y-5">
      {has("headline") && (
        <Field
          {...field("headline")}
          label={isEmail ? "Ämnesrad" : "Rubrik / hook"}
          limit={limits.headline}
        />
      )}
      {has("preheader") && (
        <Field
          {...field("preheader")}
          label="Förhandstext"
          limit={limits.preheader}
        />
      )}
      <Field
        {...field("bodyText")}
        label="Brödtext"
        limit={bodyLimit}
        rows={6}
      />
      {has("link") && (
        <Field
          {...field("link")}
          label="Länk"
          placeholder="t.ex. acme.se/kampanj"
        />
      )}
      {cta && hashtags ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {cta}
          {hashtags}
        </div>
      ) : (
        cta || hashtags
      )}
    </div>
  );
}

function TabDivider() {
  return <span aria-hidden className="mx-1 my-1.5 w-px bg-gray-300" />;
}

function RevertButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${buttonGhost} ${buttonSm}`}
    >
      <RotateCcw className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

interface CardHeaderProps {
  title: string;
  dirty: boolean;
  action: ReactNode;
  tools: ReactNode;
  revertLabel: string;
  onRevert: () => void;
}

function CardHeader({
  title,
  dirty,
  action,
  tools,
  revertLabel,
  onRevert,
}: CardHeaderProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold">
          <span className="truncate">{title}</span>
          {dirty && <span className={`${badgeWarn} shrink-0`}>Osparad</span>}
        </h2>
        <div className="shrink-0">{action}</div>
      </div>
      <div className="flex items-center gap-2 border-t border-gray-100 pt-3">
        {tools}
        {dirty && (
          <div className="ml-auto">
            <RevertButton onClick={onRevert}>{revertLabel}</RevertButton>
          </div>
        )}
      </div>
    </div>
  );
}

const REWRITE_OPTIONS: { mode: RewriteMode; label: string }[] = [
  { mode: "shorter", label: "Gör kortare" },
  { mode: "salesy", label: "Mer säljande" },
  { mode: "hook", label: "Byt hook" },
];

function RewriteMenu({
  busy,
  onRewrite,
}: {
  busy: boolean;
  onRewrite: (mode: RewriteMode, instruction?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function run(mode: RewriteMode, text?: string) {
    setOpen(false);
    onRewrite(mode, text);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`${buttonSecondary} ${buttonSm}`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Wand2 className="h-3.5 w-3.5" />
        )}
        {busy ? "Skriver om…" : "Skriv om"}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 z-20 mt-1 w-64 rounded-lg border border-gray-200 bg-white p-1 shadow-lg"
        >
          {REWRITE_OPTIONS.map(({ mode, label }) => (
            <button
              key={mode}
              type="button"
              role="menuitem"
              onClick={() => run(mode)}
              className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-gray-100"
            >
              {label}
            </button>
          ))}
          <form
            className="mt-1 flex gap-1 border-t border-gray-100 p-1 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!instruction.trim()) return;
              run("custom", instruction.trim());
              setInstruction("");
            }}
          >
            <input
              type="text"
              maxLength={300}
              placeholder="Egen instruktion…"
              aria-label="Egen instruktion"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              className={`${inputClass} py-1.5 text-sm`}
            />
            <button
              type="submit"
              disabled={!instruction.trim()}
              className={`${buttonPrimary} ${buttonSm}`}
            >
              Kör
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function tabClass(active: boolean) {
  return `relative whitespace-nowrap rounded-md px-3.5 py-2 text-sm font-medium transition ${
    active
      ? "bg-white text-pink-700 ring-1 ring-pink-200"
      : "text-gray-600 hover:bg-white/70 hover:text-black active:bg-white"
  }`;
}

export default function VisualEditor({
  campaign,
}: {
  campaign: EditorCampaign;
}) {
  const [posts, setPosts] = useState<Post[]>(campaign.posts);
  const [saved, setSaved] = useState<Record<string, Post>>(() =>
    Object.fromEntries(campaign.posts.map((p) => [p.id, p])),
  );
  const [activePlatform, setActivePlatform] = useState<Platform | "ALL">(
    "ALL",
  );
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const [imageUrl, setImageUrl] = useState<string | null>(campaign.imageUrl);
  const [imagePrompt, setImagePrompt] = useState("");
  const [updatingImage, setUpdatingImage] = useState(false);
  const [imageError, setImageError] = useState("");
  const [rewriting, setRewriting] = useState<Record<string, boolean>>({});
  const [rewriteErrors, setRewriteErrors] = useState<Record<string, string>>(
    {},
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleRewrite(
    post: Post,
    mode: RewriteMode,
    instruction?: string,
  ) {
    setRewriting((r) => ({ ...r, [post.id]: true }));
    setRewriteErrors((e) => ({ ...e, [post.id]: "" }));
    try {
      const { fields } = await rewritePostText(post.id, {
        mode,
        instruction,
        current: Object.fromEntries(EDITABLE.map((f) => [f, post[f]])),
      });
      if (saveState !== "saving") setSaveState("idle");
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, ...fields } : p)),
      );
    } catch (err) {
      setRewriteErrors((e) => ({
        ...e,
        [post.id]:
          err instanceof Error ? err.message : "Omskrivningen misslyckades",
      }));
    } finally {
      setRewriting((r) => ({ ...r, [post.id]: false }));
    }
  }

  async function handleRegenerateImage() {
    setUpdatingImage(true);
    setImageError("");
    try {
      const data = await regenerateCampaignImage(campaign.id, imagePrompt);
      if (data.imageUrl) setImageUrl(data.imageUrl);
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : "Vi kunde inte generera en ny bild. Försök igen.",
      );
    } finally {
      setUpdatingImage(false);
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpdatingImage(true);
    setImageError("");
    try {
      const data = await uploadCampaignImage(campaign.id, file);
      if (data.imageUrl) setImageUrl(data.imageUrl);
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : "Vi kunde inte ladda upp bilden. Försök igen.",
      );
    } finally {
      setUpdatingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const platformPosts = ORDERED_PLATFORMS.flatMap((platform) => {
    const post = posts.find((p) => p.platform === platform);
    return post
      ? [{ platform, post, dirty: isDirty(post, saved[post.id]) }]
      : [];
  });

  const currentPost =
    posts.find((p) => p.platform === activePlatform) || posts[0];
  const showAll = activePlatform === "ALL";
  const dirtyPosts = posts.filter((p) => isDirty(p, saved[p.id]));
  const hasUnsaved = dirtyPosts.length > 0;
  const currentDirty = currentPost
    ? isDirty(currentPost, saved[currentPost.id])
    : false;

  function selectPlatform(platform: Platform | "ALL") {
    if (platform === activePlatform) return;
    setActivePlatform(platform);
    window.scrollTo({ top: 0 });
  }

  function updateField(postId: string, field: EditableField, value: string) {
    if (saveState !== "saving") setSaveState("idle");
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, [field]: value } : p)),
    );
  }

  function revertPost(postId: string) {
    const original = saved[postId];
    if (!original) return;
    setPosts((prev) => prev.map((p) => (p.id === postId ? original : p)));
  }

  async function handleSave() {
    if (!hasUnsaved || saveState === "saving") return;
    setSaveState("saving");
    setSaveError("");

    const results = await Promise.all(
      dirtyPosts.map(async (post) => {
        try {
          await updatePost(
            post.id,
            Object.fromEntries(EDITABLE.map((f) => [f, post[f]])),
          );
          return { post, ok: true };
        } catch {
          return { post, ok: false };
        }
      }),
    );

    setSaved((prev) => {
      const next = { ...prev };
      for (const r of results) if (r.ok) next[r.post.id] = r.post;
      return next;
    });

    const failed = results.filter((r) => !r.ok);
    if (failed.length) {
      setSaveState("error");
      setSaveError(
        `Kunde inte spara ${failed
          .map((r) => PLATFORM_LABELS[r.post.platform])
          .join(", ")}. Försök igen.`,
      );
    } else {
      setSaveState("saved");
      setTimeout(() => setSaveState((s) => (s === "saved" ? "idle" : s)), 2500);
    }
  }

  async function handleCopy() {
    if (!currentPost) return;
    const isEmail = currentPost.platform === "EMAIL";
    const prefix: Partial<Record<EditableField, string>> = {
      headline: isEmail ? "Ämnesrad: " : "",
      preheader: "Förhandstext: ",
    };
    const fullText = fieldsFor(currentPost.platform)
      .filter((f) => currentPost[f])
      .map((f) => `${prefix[f] ?? ""}${currentPost[f]}`)
      .join(currentPost.platform === "SMS" ? " " : "\n\n");

    try {
      await navigator.clipboard.writeText(fullText);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
    setTimeout(() => setCopyState("idle"), 2000);
  }

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });

  useEffect(() => {
    if (!hasUnsaved) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsaved]);

  if (!currentPost) {
    return (
      <StatusCard
        title="Kampanjen har inga inlägg"
        action={
          <Link href={CAMPAIGNS_PATH} className={buttonPrimary}>
            <ArrowLeft className="h-4 w-4" />
            Till kampanjer
          </Link>
        }
      />
    );
  }

  const platformLabel = PLATFORM_LABELS[currentPost.platform];
  const saveLabel = hasUnsaved ? "Spara" : "Sparat";

  return (
    <div className={`${pageClass} flex flex-col`}>
      <Header
        breadcrumb={
          <nav aria-label="Brödsmulor" className="min-w-0">
            <ol className="flex min-w-0 items-center gap-1 text-sm sm:gap-2">
              <li className="shrink-0">
                <Link
                  href={CAMPAIGNS_PATH}
                  onClick={(e) => {
                    if (
                      hasUnsaved &&
                      !window.confirm(
                        "Du har osparade ändringar. Vill du lämna utan att spara?",
                      )
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className="-ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-gray-600 transition hover:bg-gray-100 hover:text-black"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  <span className="max-sm:sr-only">Kampanjer</span>
                </Link>
              </li>
              <li aria-hidden className="text-gray-300 max-sm:hidden">
                /
              </li>
              <li
                aria-current="page"
                className="min-w-0 truncate font-semibold text-gray-900"
              >
                {campaign.title}
              </li>
            </ol>
          </nav>
        }
        rightSlot={
          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href={`/api/campaigns/${campaign.id}/export`}
              download
              title="Ladda ner alla texter (CSV + TXT) och bilder som ZIP"
              onClick={(e) => {
                if (
                  hasUnsaved &&
                  !window.confirm(
                    "Exporten innehåller bara sparade ändringar. Vill du exportera ändå?",
                  )
                ) {
                  e.preventDefault();
                }
              }}
              className={buttonSecondary}
            >
              <PackageOpen className="h-4 w-4" />
              <span className="max-sm:sr-only">Exportera</span>
            </a>
            <button
              type="button"
              onClick={handleSave}
              disabled={!hasUnsaved || saveState === "saving"}
              title="Spara (Ctrl+S)"
              className={`${buttonPrimary} min-w-28`}
            >
              {saveState === "saving" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : saveState === "saved" || !hasUnsaved ? (
                <Check className="h-4 w-4" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span aria-live="polite">{saveLabel}</span>
            </button>
          </div>
        }
        below={
          <div className="border-t border-gray-200">
            <div
              className={`${containerClass} flex items-center gap-3 overflow-x-auto py-3`}
            >
              <div
                role="tablist"
                aria-label="Plattform"
                className="inline-flex shrink-0 gap-1 rounded-lg border border-gray-200 bg-gray-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={showAll}
                  onClick={() => selectPlatform("ALL")}
                  className={`${tabClass(showAll)} inline-flex items-center gap-1.5`}
                >
                  <LayoutGrid className="h-4 w-4" />
                  Översikt
                </button>
                <TabDivider />
                {platformPosts.map(({ platform, dirty }) => {
                  const active = activePlatform === platform;
                  return (
                    <Fragment key={platform}>
                      {(platform === "GOOGLE_ADS" || platform === "EMAIL") && (
                        <TabDivider />
                      )}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => selectPlatform(platform)}
                        className={tabClass(active)}
                      >
                        {PLATFORM_LABELS[platform]}
                        {dirty && (
                          <span
                            className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle"
                            title="Osparade ändringar"
                          />
                        )}
                      </button>
                    </Fragment>
                  );
                })}
              </div>
            </div>
          </div>
        }
      />

      {saveState === "error" && (
        <div className={`${containerClass} mt-6`}>
          <ErrorMessage message={saveError} />
        </div>
      )}

      {showAll ? (
        <div className={`${containerClass} flex-1 py-8 sm:py-12`}>
          <ul className={editorGrid}>
            {platformPosts.map(({ platform, post, dirty }) => (
              <li
                key={post.id}
                className={`${editorCard} ${dirty ? "border-amber-300" : ""}`}
              >
                <CardHeader
                  title={PLATFORM_LABELS[platform]}
                  dirty={dirty}
                  revertLabel="Ångra"
                  onRevert={() => revertPost(post.id)}
                  tools={
                    <RewriteMenu
                      busy={!!rewriting[post.id]}
                      onRewrite={(mode, text) =>
                        handleRewrite(post, mode, text)
                      }
                    />
                  }
                  action={
                    <button
                      type="button"
                      onClick={() => selectPlatform(platform)}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Förhandsvisa
                    </button>
                  }
                />
                <ErrorMessage message={rewriteErrors[post.id]} />
                <PostFields
                  post={post}
                  onChange={(field, value) =>
                    updateField(post.id, field, value)
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className={`${containerClass} ${editorGrid} flex-1 py-8 sm:py-12`}>
          <div className="space-y-6 sm:space-y-8">
            <div className={editorCard}>
              <CardHeader
                title={`Redigera text för ${platformLabel}`}
                dirty={currentDirty}
                revertLabel="Ångra ändringar"
                onRevert={() => revertPost(currentPost.id)}
                tools={
                  <RewriteMenu
                    busy={!!rewriting[currentPost.id]}
                    onRewrite={(mode, text) =>
                      handleRewrite(currentPost, mode, text)
                    }
                  />
                }
                action={
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`${buttonSecondary} ${buttonSm}`}
                  >
                    {copyState === "copied" ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : copyState === "error" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span aria-live="polite">
                      {copyState === "copied"
                        ? "Kopierat!"
                        : copyState === "error"
                          ? "Kopieringen misslyckades"
                          : "Kopiera text"}
                    </span>
                  </button>
                }
              />

              <ErrorMessage message={rewriteErrors[currentPost.id]} />
              <PostFields
                post={currentPost}
                onChange={(field, value) =>
                  updateField(currentPost.id, field, value)
                }
              />

              {currentPost.platform === "EMAIL" && (
                <EmailHtmlActions
                  campaignTitle={campaign.title}
                  email={{
                    subject: currentPost.headline,
                    preheader: currentPost.preheader,
                    bodyText: currentPost.bodyText,
                    cta: currentPost.cta,
                    ctaUrl:
                      currentPost.link ||
                      campaign.ctaLink ||
                      campaign.tenant.website,
                    brandName: campaign.tenant.name,
                    brandColors: campaign.tenant.brandColors,
                    imageSrc: imageUrl,
                    logoSrc: campaign.tenant.avatarUrl,
                    website: campaign.tenant.website,
                  }}
                />
              )}
            </div>

            {currentPost.platform !== "SMS" &&
              currentPost.platform !== "GOOGLE_ADS" && (
                <div className={`${cardClass} ${cardPad} space-y-5`}>
                  <h2 className={sectionTitle}>Kampanjbild</h2>

                  <div>
                    <label htmlFor="imagePrompt" className={labelClass}>
                      Egen AI-bildprompt (valfritt)
                    </label>
                    <input
                      id="imagePrompt"
                      type="text"
                      placeholder="t.ex. Minimalistisk produktbild ovanifrån på ett varmt ekbord, mjukt solljus"
                      value={imagePrompt}
                      onChange={(e) => setImagePrompt(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="flex gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={handleRegenerateImage}
                      disabled={updatingImage}
                      className={`${buttonPrimary} ${imageActionClass}`}
                    >
                      <RefreshCw
                        className={`h-4 w-4 shrink-0 ${
                          updatingImage ? "animate-spin" : ""
                        }`}
                      />
                      {updatingImage ? "Genererar…" : "Ny AI-bild"}
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={updatingImage}
                      className={`${buttonSecondary} ${imageActionClass}`}
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      Ladda upp
                    </button>

                    {imageUrl && (
                      <a
                        href={imageUrl}
                        download={`${campaign.title
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")}-kampanj.png`}
                        className={`${buttonSecondary} ${imageActionClass}`}
                      >
                        <Download className="h-4 w-4 shrink-0" />
                        Ladda ner
                      </a>
                    )}
                  </div>

                  <ErrorMessage message={imageError} />
                </div>
              )}
          </div>

          <div className="flex flex-col items-center lg:sticky lg:top-36">
            <PostPreview
              post={currentPost}
              orgName={campaign.tenant.name}
              profile={{
                ...campaign.tenant,
                // JSON column, validated by workspaceProfileSchema on save.
                handles: campaign.tenant.handles as BrandProfileLike["handles"],
              }}
              imageUrl={imageUrl}
              updatingImage={updatingImage}
            />
          </div>
        </div>
      )}
    </div>
  );
}
