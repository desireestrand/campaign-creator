"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Platform } from "@prisma/client";
import type { getCampaignForEditor } from "@/database/campaigns";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronUp,
  Download,
  ImageIcon,
  ImageUp,
  LayoutList,
  Link2,
  Link2Off,
  Loader2,
  type LucideIcon,
  PackageOpen,
  PenLine,
  RefreshCw,
  Type,
  Undo2,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import PostPreview, {
  type AdVariants,
} from "@/components/campaigns/PostPreview";
import BrandAvatar from "@/components/ui/BrandAvatar";
import ErrorMessage from "@/components/ui/ErrorMessage";
import StatusCard from "@/components/ui/StatusCard";
import Field, { CharCount } from "@/components/ui/Field";
import SegmentedControl from "@/components/ui/SegmentedControl";
import SaveButton from "@/components/ui/SaveButton";
import ConfirmModal from "@/components/ui/ConfirmModal";
import UnsavedChangesGuard from "@/components/ui/UnsavedChangesGuard";
import CopyButton from "@/components/ui/CopyButton";
import EmailHtmlActions from "@/components/campaigns/EmailHtmlActions";
import PublishButton from "@/components/campaigns/PublishButton";
import type { AdDefaults } from "@/components/campaigns/MetaAdsPlanForm";
import PerformanceStrip, {
  type CampaignInsights,
} from "@/components/campaigns/PerformanceStrip";
import {
  isPublishPlatform,
  type PublicationView,
  type SocialAccountView,
} from "@/lib/publishing/channels";
import PageWrapper from "@/components/layout/PageWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import { ImageOptions, TextOptions } from "@/components/campaigns/PostOptions";
import {
  regenerateCampaignImage,
  rewritePostText,
  savePost,
  uploadCampaignImage,
} from "@/utils/campaignService";
import {
  CHAR_LIMITS,
  PLATFORMS,
  PLATFORM_LABELS,
  POST_FIELDS,
  smsBodyLimit,
  type CharLimits,
} from "@/lib/campaignOptions";
import {
  buttonGhost,
  buttonLg,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardHeaderTitle,
  cardIcon,
  containerClass,
  iconButton,
  inputClass,
  inputSingleClass,
  mutedText,
  subtleText,
} from "@/utils/styles";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

type EditorCampaign = NonNullable<
  Awaited<ReturnType<typeof getCampaignForEditor>>
>;
type Post = EditorCampaign["posts"][number];
type EditableField =
  | "headline"
  | "preheader"
  | "description"
  | "bodyText"
  | "hashtags"
  | "cta"
  | "link";
type VariantKey = "A" | "B";
type ImageSlot = "A" | "B";
type VersionText = Pick<
  Post,
  "headline" | "preheader" | "description" | "bodyText" | "hashtags" | "cta"
>;
type Versions = { A: VersionText; B?: VersionText };

interface PostState {
  post: Post;
  versions: Versions;
  textVariant: VariantKey;
  imageVariant: ImageSlot;
}
type RewriteMode = "shorter" | "salesy" | "hook" | "custom";
type SaveState = "idle" | "saving" | "saved" | "error";
const ORDERED_PLATFORMS = PLATFORMS as Platform[];
const fieldsFor = (platform: Platform) =>
  (POST_FIELDS[platform] ?? []) as EditableField[];

const editorInput = "!border-gray-300";

const supportsImage = (platform: Platform) => platform !== "SMS";

function ChannelStatus({ dirty, warn }: { dirty: boolean; warn: boolean }) {
  if (warn) {
    return (
      <span title="Överskrider teckengränsen" className="shrink-0">
        <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-hidden />
        <span className="sr-only">Överskrider teckengränsen</span>
      </span>
    );
  }
  if (dirty) {
    return (
      <span title="Osparade ändringar" className="shrink-0">
        <span className="block h-2 w-2 rounded-full bg-amber-500" aria-hidden />
        <span className="sr-only">Osparade ändringar</span>
      </span>
    );
  }
  return null;
}

type PublishLink = "connected" | "disconnected" | "manual";

const PUBLISH_LINK: Record<
  PublishLink,
  { icon: LucideIcon; label: string; className: string }
> = {
  connected: {
    icon: Link2,
    label: "Ansluten för publicering",
    className: "text-pink-600",
  },
  disconnected: {
    icon: Link2,
    label: "Inte ansluten, anslut i Inställningar",
    className: "text-gray-500",
  },
  manual: {
    icon: Link2Off,
    label: "Ingen publiceringskoppling, kopiera eller exportera",
    className: "text-gray-300",
  },
};

function PublishLinkIcon({ link }: { link: PublishLink }) {
  const { icon: Icon, label, className } = PUBLISH_LINK[link];
  return (
    <span title={label} className="shrink-0">
      <Icon className={`h-3.5 w-3.5 ${className}`} aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

function extractVersion(post: VersionText): VersionText {
  return {
    headline: post.headline ?? null,
    preheader: post.preheader ?? null,
    description: post.description ?? null,
    bodyText: post.bodyText,
    hashtags: post.hashtags ?? null,
    cta: post.cta ?? null,
  };
}

function initialState(post: Post): PostState {
  const stored = (v: VariantKey) => {
    const row = post.versions.find((x) => x.variant === v);
    return row && extractVersion(row);
  };
  return {
    post,
    versions: { A: stored("A") ?? extractVersion(post), B: stored("B") },
    textVariant: post.textVariant,
    imageVariant: post.imageVariant,
  };
}

function fingerprint({ post, versions, textVariant, imageVariant }: PostState) {
  return JSON.stringify([post.link ?? "", textVariant, imageVariant, versions]);
}

function hasCharWarning(post: Post): boolean {
  const limits: CharLimits = CHAR_LIMITS[post.platform];
  const bodyLimit =
    post.platform === "SMS" ? smsBodyLimit(post.link) : limits.body;
  if (limits.headline && (post.headline?.length ?? 0) > limits.headline)
    return true;
  if (limits.preheader && (post.preheader?.length ?? 0) > limits.preheader)
    return true;
  if (
    limits.description &&
    (post.description?.length ?? 0) > limits.description
  )
    return true;
  if (bodyLimit && (post.bodyText?.length ?? 0) > bodyLimit) return true;
  if (limits.cta && (post.cta?.length ?? 0) > limits.cta) return true;
  return false;
}

const QUICK_REWRITES: { mode: RewriteMode; label: string }[] = [
  { mode: "shorter", label: "Kortare" },
  { mode: "salesy", label: "Mer säljande" },
  { mode: "hook", label: "Byt hook" },
];

function OptionSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2.5">
        <span className={cardIcon}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
        <span className={cardHeaderTitle}>{title}</span>
      </h3>
      {children}
    </section>
  );
}

function AiRewriteBar({
  busy,
  onRewrite,
  extraActions,
}: {
  busy: boolean;
  onRewrite: (mode: RewriteMode, instruction?: string) => void;
  extraActions?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState("");

  function run(mode: RewriteMode, text?: string) {
    onRewrite(mode, text);
    setInstruction("");
    setOpen(false);
  }

  function submitCustom(e: FormEvent) {
    e.preventDefault();
    if (!instruction.trim() || busy) return;
    run("custom", instruction.trim());
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`${buttonSecondary} ${buttonSm} ${
            open ? "border-pink-200! bg-pink-50! text-pink-700!" : ""
          }`}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Wand2 className="h-3.5 w-3.5" aria-hidden />
          )}
          {busy ? "Skriver om…" : "Beskriv omskrivning"}
        </button>
        {extraActions}
      </div>

      {open && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REWRITES.map(({ mode, label }) => (
              <button
                key={mode}
                type="button"
                disabled={busy}
                onClick={() => run(mode)}
                className={`${buttonSecondary} ${buttonSm}`}
              >
                {label}
              </button>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={submitCustom}>
            <input
              type="text"
              autoFocus
              maxLength={300}
              placeholder="t.ex. Mer personlig ton…"
              aria-label="Beskriv hur texten ska skrivas om"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              className={inputSingleClass}
            />
            <button
              type="submit"
              disabled={!instruction.trim() || busy}
              className={buttonSecondary}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              Skriv om
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

interface PostFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  limit?: number;
  rows?: number;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

function PostField({
  id,
  label,
  value,
  onChange,
  limit,
  rows,
  placeholder,
  className = "",
  disabled,
}: PostFieldProps) {
  const inputProps = {
    id,
    value,
    placeholder,
    disabled,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(e.target.value),
    "aria-invalid": limit === undefined ? undefined : value.length > limit,
  };

  return (
    <Field
      label={label}
      htmlFor={id}
      aside={
        limit === undefined ? undefined : (
          <CharCount value={value.length} max={limit} />
        )
      }
    >
      {rows ? (
        <textarea
          {...inputProps}
          rows={rows}
          className={`${inputClass} ${editorInput} resize-y leading-relaxed ${className}`}
        />
      ) : (
        <input
          {...inputProps}
          type="text"
          className={`${inputSingleClass} ${editorInput} ${className}`}
        />
      )}
    </Field>
  );
}

function PostFields({
  post,
  onChange,
  disabled = false,
}: {
  post: Post;
  onChange: (field: EditableField, value: string) => void;
  disabled?: boolean;
}) {
  const limits: CharLimits = CHAR_LIMITS[post.platform];
  const field = (name: EditableField) => ({
    id: `${post.id}-${name}`,
    value: post[name] ?? "",
    onChange: (value: string) => onChange(name, value),
    disabled,
  });

  const isEmail = post.platform === "EMAIL";
  const isSms = post.platform === "SMS";
  const isMetaAd = post.platform === "META_ADS";
  const bodyLimit = isSms ? smsBodyLimit(post.link) : limits.body;

  const render: Record<EditableField, () => ReactNode> = {
    headline: () => (
      <PostField
        {...field("headline")}
        label={isEmail ? "Ämnesrad" : "Rubrik"}
        limit={limits.headline}
      />
    ),
    preheader: () => (
      <PostField
        {...field("preheader")}
        label="Förhandstext"
        limit={limits.preheader}
      />
    ),
    description: () => (
      <PostField
        {...field("description")}
        label="Beskrivning"
        limit={limits.description}
      />
    ),
    bodyText: () => (
      <PostField
        {...field("bodyText")}
        label={isMetaAd ? "Primär text" : "Brödtext"}
        limit={bodyLimit}
        rows={5}
      />
    ),
    link: () => (
      <PostField
        {...field("link")}
        label="Länk"
        placeholder="t.ex. exempel.se/kampanj"
        className="font-mono"
      />
    ),
    cta: () => (
      <PostField
        {...field("cta")}
        label={isEmail ? "Knapptext" : "CTA"}
        limit={limits.cta}
      />
    ),
    hashtags: () => (
      <PostField
        {...field("hashtags")}
        label="Hashtaggar"
        className="text-pink-700"
      />
    ),
  };

  return (
    <div className="space-y-4">
      {fieldsFor(post.platform).map((name) => (
        <Fragment key={name}>{render[name]()}</Fragment>
      ))}
    </div>
  );
}

export default function VisualEditor({
  campaign,
  socialAccounts,
  initialPublications,
  adDefaults,
}: {
  campaign: EditorCampaign;
  socialAccounts: SocialAccountView[];
  initialPublications: PublicationView[];
  adDefaults: AdDefaults;
}) {
  const [publications, setPublications] = useState(initialPublications);
  const [insights, setInsights] = useState<CampaignInsights | null>(null);
  const liveKey = publications
    .filter((p) => p.status !== "FAILED")
    .map((p) => p.id)
    .join(",");

  useEffect(() => {
    if (!liveKey) return;
    let cancelled = false;
    fetch(`/api/campaigns/${campaign.id}/insights`)
      .then((res) => (res.ok ? (res.json() as Promise<CampaignInsights>) : null))
      .then((data) => {
        if (cancelled || !data) return;
        setInsights(data);
        const synced = new Map(data.publications.map((p) => [p.id, p]));
        setPublications((list) =>
          list.map((p) => {
            const s = synced.get(p.id);
            return s
              ? {
                  ...p,
                  status: s.status,
                  effectiveStatus: s.effectiveStatus,
                  metaCampaignStatus: s.metaCampaignStatus,
                  pausedAt: s.pausedAt,
                }
              : p;
          }),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [campaign.id, liveKey]);
  const initial = campaign.posts.map(initialState);
  const byId = <T,>(pick: (s: PostState) => T) =>
    Object.fromEntries(initial.map((s) => [s.post.id, pick(s)]));

  const [posts, setPosts] = useState<Post[]>(() => initial.map((s) => s.post));
  const [saved, setSaved] = useState<Record<string, PostState>>(() =>
    byId((s) => s),
  );
  const [textVariants, setTextVariants] = useState<Record<string, Versions>>(
    () => byId((s) => s.versions),
  );
  const [activeTextVariant, setActiveTextVariant] = useState<
    Record<string, VariantKey>
  >(() => byId((s) => s.textVariant));

  const [imageA, setImageA] = useState<string | null>(campaign.imageUrl);
  const [imageB, setImageB] = useState<string | null>(campaign.imageUrlB);
  const [selectedImageSlot, setSelectedImageSlot] = useState<
    Record<string, ImageSlot>
  >(() => byId((s) => s.imageVariant));

  const [viewMode, setViewMode] = useState<"focus" | "overview">("focus");
  const [confirmExport, setConfirmExport] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>(
    {},
  );
  const [activePlatform, setActivePlatform] = useState<Platform>(
    () =>
      ORDERED_PLATFORMS.find((pl) =>
        campaign.posts.some((p) => p.platform === pl),
      ) ?? "INSTAGRAM",
  );
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");

  const [imagePrompt, setImagePrompt] = useState("");
  const [promptOpen, setPromptOpen] = useState(false);
  const [updatingImage, setUpdatingImage] = useState(false);
  const [generatingImage, setGeneratingImage] = useState<ImageSlot | null>(
    null,
  );
  const [generatingText, setGeneratingText] = useState<
    Record<string, VariantKey | null>
  >({});
  const [imageError, setImageError] = useState("");
  const [rewriting, setRewriting] = useState<Record<string, boolean>>({});
  const [rewriteErrors, setRewriteErrors] = useState<Record<string, string>>(
    {},
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const channelBar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    channelBar.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activePlatform, viewMode]);

  function textOptionsFor(post: Post): Versions {
    const active = activeTextVariant[post.id] ?? "A";
    const stored = textVariants[post.id] ?? { A: extractVersion(post) };
    return { ...stored, [active]: extractVersion(post) } as Versions;
  }

  function stateOf(post: Post): PostState {
    return {
      post,
      versions: textOptionsFor(post),
      textVariant: activeTextVariant[post.id] ?? "A",
      imageVariant: selectedImageSlot[post.id] ?? "A",
    };
  }

  function isDirty(post: Post) {
    const last = saved[post.id];
    return !last || fingerprint(stateOf(post)) !== fingerprint(last);
  }

  const platformPosts = ORDERED_PLATFORMS.flatMap((platform) => {
    const post = posts.find((p) => p.platform === platform);
    return post
      ? [{ platform, post, dirty: isDirty(post), warn: hasCharWarning(post) }]
      : [];
  });

  const currentPost =
    posts.find((p) => p.platform === activePlatform) || posts[0];
  const dirtyPosts = posts.filter(isDirty);
  const hasUnsaved = dirtyPosts.length > 0;
  const currentDirty = currentPost ? isDirty(currentPost) : false;
  const currentHasImage = currentPost
    ? supportsImage(currentPost.platform)
    : false;

  function imageForPost(postId: string): string | null {
    const slot = selectedImageSlot[postId] ?? "A";
    return slot === "B" ? imageB : imageA;
  }

  function selectImage(postId: string, slot: ImageSlot) {
    if (saveState !== "saving") setSaveState("idle");
    setSelectedImageSlot((prev) => ({ ...prev, [postId]: slot }));
  }

  const activeImageUrl = currentPost ? imageForPost(currentPost.id) : imageA;
  const currentImageSlot: ImageSlot = currentPost
    ? (selectedImageSlot[currentPost.id] ?? "A")
    : "A";

  function applyText(
    postId: string,
    text: Partial<VersionText & { link: string | null }>,
  ) {
    if (saveState !== "saving") setSaveState("idle");
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, ...text } : p)),
    );
  }

  function selectTextVariant(post: Post, variant: VariantKey) {
    const current = activeTextVariant[post.id] ?? "A";
    const versions = textOptionsFor(post);
    const target = versions[variant];
    if (current === variant || !target) return;

    setTextVariants((prev) => ({ ...prev, [post.id]: versions }));
    setActiveTextVariant((prev) => ({ ...prev, [post.id]: variant }));
    applyText(post.id, target);
  }

  async function handleGenerateText(post: Post, key: VariantKey) {
    const versions = textOptionsFor(post);
    const base = versions[key] ?? versions.A;
    setGeneratingText((g) => ({ ...g, [post.id]: key }));
    setRewriting((r) => ({ ...r, [post.id]: true }));
    setRewriteErrors((e) => ({ ...e, [post.id]: "" }));
    try {
      const { fields } = await rewritePostText(post.id, {
        mode: "hook",
        current: { ...base, link: post.link },
      });
      const next: VersionText = { ...base, ...fields };
      setTextVariants((prev) => ({
        ...prev,
        [post.id]: { ...versions, [key]: next },
      }));
      setActiveTextVariant((prev) => ({ ...prev, [post.id]: key }));
      applyText(post.id, next);
    } catch (err) {
      setRewriteErrors((e) => ({
        ...e,
        [post.id]:
          err instanceof Error ? err.message : `Kunde inte skapa Text ${key}`,
      }));
    } finally {
      setGeneratingText((g) => ({ ...g, [post.id]: null }));
      setRewriting((r) => ({ ...r, [post.id]: false }));
    }
  }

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
        current: { ...extractVersion(post), link: post.link },
      });
      applyText(post.id, fields);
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

  function setImage(slot: ImageSlot, url: string) {
    if (slot === "A") setImageA(url);
    else setImageB(url);
  }

  async function handleGenerateImage(postId: string, slot: ImageSlot) {
    setUpdatingImage(true);
    setGeneratingImage(slot);
    setImageError("");
    try {
      const { imageUrl } = await regenerateCampaignImage(
        campaign.id,
        imagePrompt,
        slot,
      );
      setImage(slot, imageUrl);
      selectImage(postId, slot);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : "Kunde inte generera en ny bild.",
      );
    } finally {
      setGeneratingImage(null);
      setUpdatingImage(false);
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !currentPost) return;
    const slot = currentImageSlot;
    setUpdatingImage(true);
    setImageError("");
    try {
      const { imageUrl } = await uploadCampaignImage(campaign.id, file, slot);
      setImage(slot, imageUrl);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : "Kunde inte ladda upp bilden.",
      );
    } finally {
      setUpdatingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function updateField(postId: string, field: EditableField, value: string) {
    applyText(postId, { [field]: value });
  }

  function revertPost(postId: string) {
    const last = saved[postId];
    if (!last) return;
    setPosts((prev) => prev.map((p) => (p.id === postId ? last.post : p)));
    setTextVariants((prev) => ({ ...prev, [postId]: last.versions }));
    setActiveTextVariant((prev) => ({ ...prev, [postId]: last.textVariant }));
    setSelectedImageSlot((prev) => ({ ...prev, [postId]: last.imageVariant }));
  }

  async function saveChannel(post: Post): Promise<boolean> {
    const state = stateOf(post);
    try {
      await savePost(post.id, {
        link: post.link,
        textVariant: state.textVariant,
        imageVariant: state.imageVariant,
        versions: state.versions,
      });
      setSaved((prev) => ({ ...prev, [post.id]: state }));
      return true;
    } catch {
      return false;
    }
  }

  async function handleSave() {
    if (!hasUnsaved || saveState === "saving") return;
    setSaveState("saving");
    setSaveError("");

    const results = await Promise.all(
      dirtyPosts.map(async (post) => {
        const state = stateOf(post);
        try {
          await savePost(post.id, {
            link: post.link,
            textVariant: state.textVariant,
            imageVariant: state.imageVariant,
            versions: state.versions,
          });
          return { state, ok: true };
        } catch {
          return { state, ok: false };
        }
      }),
    );

    setSaved((prev) => {
      const next = { ...prev };
      for (const r of results) if (r.ok) next[r.state.post.id] = r.state;
      return next;
    });

    const failed = results.filter((r) => !r.ok);
    if (failed.length) {
      setSaveState("error");
      setSaveError(
        `Kunde inte spara ${failed
          .map((r) => PLATFORM_LABELS[r.state.post.platform])
          .join(", ")}.`,
      );
    } else {
      setSaveState("saved");
      setTimeout(() => setSaveState((s) => (s === "saved" ? "idle" : s)), 2500);
    }
  }

  function buildCopyText(post: Post) {
    const isEmail = post.platform === "EMAIL";
    const prefix: Partial<Record<EditableField, string>> = {
      headline: isEmail ? "Ämnesrad: " : "",
      preheader: "Förhandstext: ",
    };
    return fieldsFor(post.platform)
      .filter((f) => post[f])
      .map((f) => `${prefix[f] ?? ""}${post[f]}`)
      .join(post.platform === "SMS" ? " " : "\n\n");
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

  if (!currentPost) {
    return (
      <StatusCard
        title="Kampanjen har inga inlägg"
        action={
          <Link
            href={CAMPAIGNS_PATH}
            className={`${buttonPrimary} ${buttonLg}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Till kampanjer
          </Link>
        }
      />
    );
  }

  const platformLabel = PLATFORM_LABELS[currentPost.platform];
  const isExpanded = (postId: string) => expandedCards[postId] ?? true;
  const anyExpanded = platformPosts.some(({ post }) => isExpanded(post.id));

  function toggleCard(postId: string) {
    setExpandedCards((prev) => ({
      ...prev,
      [postId]: !(prev[postId] ?? true),
    }));
  }

  function toggleAllCards(open: boolean) {
    setExpandedCards(
      Object.fromEntries(platformPosts.map(({ post }) => [post.id, open])),
    );
  }

  function renderImageOptions(post: Post) {
    return (
      <OptionSection title="Bild" icon={ImageIcon}>
        <ImageOptions
          images={{ A: imageA, B: imageB }}
          value={selectedImageSlot[post.id] ?? "A"}
          busyKey={generatingImage}
          disabled={updatingImage}
          onSelect={(slot) => selectImage(post.id, slot)}
          onCreate={(slot) => handleGenerateImage(post.id, slot)}
        />
      </OptionSection>
    );
  }

  function adVariantsFor(post: Post): AdVariants {
    const versions = textOptionsFor(post);
    return {
      text: {
        A: { ...post, ...versions.A },
        B: versions.B ? { ...post, ...versions.B } : null,
      },
      image: { A: imageA, B: imageB },
      activeText: activeTextVariant[post.id] ?? "A",
      activeImage: selectedImageSlot[post.id] ?? "A",
    };
  }

  function publishLink(platform: Platform): PublishLink {
    if (!isPublishPlatform(platform)) return "manual";
    return socialAccounts.some((a) => a.platform === platform)
      ? "connected"
      : "disconnected";
  }

  function renderPublish(post: Post, dirty: boolean) {
    const { platform } = post;
    if (!isPublishPlatform(platform)) return null;
    return (
      <PublishButton
        key={platform}
        campaignId={campaign.id}
        platform={platform}
        account={socialAccounts.find((a) => a.platform === platform)}
        publication={publications.find((p) => p.platform === platform)}
        dirty={dirty}
        adAvailability={
          platform === "META_ADS"
            ? {
                text: { A: true, B: !!textOptionsFor(post).B },
                image: { A: !!imageA, B: !!imageB },
              }
            : undefined
        }
        adDefaults={platform === "META_ADS" ? adDefaults : undefined}
        onSave={() => saveChannel(post)}
        onPublished={(published) =>
          setPublications((list) => [
            ...published,
            ...list.filter((p) => p.platform !== platform),
          ])
        }
      />
    );
  }

  function renderTextOptions(post: Post) {
    return (
      <OptionSection title="Text" icon={Type}>
        <TextOptions
          options={textOptionsFor(post)}
          value={activeTextVariant[post.id] ?? "A"}
          busyKey={generatingText[post.id] ?? null}
          disabled={!!rewriting[post.id]}
          onSelect={(v) => selectTextVariant(post, v)}
          onCreate={(v) => handleGenerateText(post, v)}
        />
      </OptionSection>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 text-xs">
      <UnsavedChangesGuard when={hasUnsaved} />
      <ConfirmModal
        isOpen={confirmExport}
        variant="primary"
        title="Exportera utan osparade ändringar?"
        description="Exporten innehåller bara det som är sparat."
        confirmText="Exportera ändå"
        onConfirm={() => {
          setConfirmExport(false);
          const link = document.createElement("a");
          link.href = `/api/campaigns/${campaign.id}/export`;
          link.download = "";
          link.click();
        }}
        onClose={() => setConfirmExport(false)}
      />
      <Header
        breadcrumb={
          <nav aria-label="Brödsmulor" className="min-w-0">
            <ol className="flex min-w-0 items-center gap-1.5 text-sm">
              <li className="shrink-0">
                <Link
                  href={CAMPAIGNS_PATH}
                  title={campaign.tenant.name}
                  className="flex items-center gap-2.5 rounded-lg py-1 pr-1 transition hover:opacity-90"
                >
                  <BrandAvatar
                    name={campaign.tenant.name}
                    profile={campaign.tenant}
                    className="h-8 w-8 text-xs"
                    shape="rounded-lg"
                  />
                  <span className="sr-only">{campaign.tenant.name}</span>
                </Link>
              </li>
              <li className="shrink-0">
                <Link
                  href={CAMPAIGNS_PATH}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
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
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <SegmentedControl
                label="Visningsläge"
                value={viewMode}
                onChange={setViewMode}
                options={[
                  { value: "focus", label: "Redigera", icon: PenLine },
                  {
                    value: "overview",
                    label: "Alla kanaler",
                    icon: LayoutList,
                  },
                ]}
              />
            </div>

            <a
              href={`/api/campaigns/${campaign.id}/export`}
              download
              title="Ladda ner exportpaket (ZIP)"
              onClick={(e) => {
                if (hasUnsaved) {
                  e.preventDefault();
                  setConfirmExport(true);
                }
              }}
              className={`${buttonSecondary} ${buttonLg}`}
            >
              <PackageOpen className="h-4 w-4" aria-hidden />
              <span className="max-sm:sr-only">Exportera</span>
            </a>

            <SaveButton
              type="button"
              onClick={handleSave}
              saving={saveState === "saving"}
              dirty={hasUnsaved}
              label={`Spara (${dirtyPosts.length})`}
              title={
                hasUnsaved
                  ? `Spara ${dirtyPosts.length} ${dirtyPosts.length === 1 ? "kanal" : "kanaler"} (Ctrl+S)`
                  : "Alla ändringar är sparade"
              }
              className="min-w-24"
            />
          </div>
        }
        below={
          <div
            ref={channelBar}
            className="relative flex items-center gap-1.5 overflow-x-auto border-t border-gray-100 px-3 py-2 lg:hidden"
          >
            {platformPosts.map(({ platform, dirty, warn }) => {
              const active =
                viewMode === "focus" && activePlatform === platform;
              return (
                <button
                  key={platform}
                  type="button"
                  title={PLATFORM_LABELS[platform]}
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    setViewMode("focus");
                    setActivePlatform(platform);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border py-1 text-xs font-medium transition ${
                    active
                      ? "border-pink-200 bg-pink-50 pr-2.5 pl-1 text-pink-700"
                      : "border-gray-200 bg-white px-1 text-gray-600"
                  }`}
                >
                  <PlatformIcon platform={platform} size="sm" />
                  <span className={active ? "" : "sr-only"}>
                    {PLATFORM_LABELS[platform]}
                  </span>
                  <ChannelStatus dirty={dirty} warn={warn} />
                </button>
              );
            })}
          </div>
        }
      />

      {saveState === "error" && (
        <div className={`${containerClass} mt-4`}>
          <ErrorMessage message={saveError} />
        </div>
      )}

      {viewMode === "overview" ? (
        <PageWrapper width="default">
          <PageHeader
            title="Alla kanaler"
            count={platformPosts.length}
            action={
              <button
                type="button"
                onClick={() => toggleAllCards(!anyExpanded)}
                className={buttonSecondary}
              >
                {anyExpanded ? (
                  <>
                    <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden />
                    Fäll ihop alla
                  </>
                ) : (
                  <>
                    <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden />
                    Fäll ut alla
                  </>
                )}
              </button>
            }
          />

          <ul className="space-y-4">
            {platformPosts.map(({ platform, post, dirty, warn }) => {
              const isOpen = isExpanded(post.id);
              const bodyId = `card-${post.id}`;
              const label = PLATFORM_LABELS[platform];
              const thumb = supportsImage(platform)
                ? imageForPost(post.id)
                : null;

              return (
                <li key={post.id} className={`${cardClass} overflow-hidden`}>
                  <div
                    className={`flex h-14 items-center justify-between gap-4 px-6 ${
                      isOpen ? "border-b border-gray-200" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCard(post.id)}
                      aria-expanded={isOpen}
                      aria-controls={bodyId}
                      className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <PlatformIcon platform={platform} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className={cardHeaderTitle}>{label}</span>
                          <ChannelStatus dirty={dirty} warn={warn} />
                        </span>
                        {!isOpen && (
                          <span className={`block truncate ${mutedText}`}>
                            {post.headline ? `${post.headline} · ` : ""}
                            {post.bodyText}
                          </span>
                        )}
                      </span>
                      {!isOpen && thumb && (
                        // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs of unknown origin
                        <img
                          src={thumb}
                          alt=""
                          className="hidden h-9 w-9 shrink-0 rounded-md border border-gray-200 object-cover sm:block"
                        />
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {dirty && (
                        <button
                          type="button"
                          onClick={() => revertPost(post.id)}
                          title="Återställ till senast sparade version"
                          aria-label={`Ångra ändringar i ${label}`}
                          className={`${buttonGhost} ${buttonSm}`}
                        >
                          <Undo2 className="h-3.5 w-3.5" aria-hidden />
                          Ångra
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActivePlatform(platform);
                          setViewMode("focus");
                        }}
                        title={`Redigera ${label} med förhandsvisning`}
                        className={`${buttonSecondary} ${buttonSm}`}
                      >
                        <PenLine className="h-3.5 w-3.5" aria-hidden />
                        Redigera
                      </button>
                      {renderPublish(post, dirty)}
                      <button
                        type="button"
                        onClick={() => toggleCard(post.id)}
                        aria-expanded={isOpen}
                        aria-controls={bodyId}
                        aria-label={
                          isOpen ? `Fäll ihop ${label}` : `Fäll ut ${label}`
                        }
                        className={`${iconButton} ml-2`}
                      >
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4" aria-hidden />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden />
                        )}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div id={bodyId} className="space-y-4 p-6">
                      <ErrorMessage message={rewriteErrors[post.id]} />
                      {supportsImage(platform) ? (
                        <div className="grid gap-5 md:grid-cols-2">
                          {renderImageOptions(post)}
                          {renderTextOptions(post)}
                        </div>
                      ) : (
                        renderTextOptions(post)
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </PageWrapper>
      ) : (
        <div className="grid w-full flex-1 grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)_420px]">
          <aside className="hidden border-r border-gray-200 bg-white lg:sticky lg:top-16 lg:flex lg:h-[calc(100dvh-4rem)] lg:flex-col lg:self-start">
            <div className="flex h-12 shrink-0 items-center border-b border-gray-200 px-4">
              <h2 className="font-semibold text-gray-900">
                Kanaler
                <span className={`ml-1 font-normal ${subtleText}`}>
                  ({platformPosts.length})
                </span>
              </h2>
            </div>

            <nav
              aria-label="Kanaler"
              className="flex-1 space-y-1 overflow-y-auto p-2.5"
            >
              {platformPosts.map(({ platform, dirty, warn }) => {
                const active = activePlatform === platform;
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => setActivePlatform(platform)}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium transition ${
                      active
                        ? "bg-pink-50 text-pink-700"
                        : "text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <PlatformIcon platform={platform} size="sm" />
                      <span className="truncate">
                        {PLATFORM_LABELS[platform]}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <ChannelStatus dirty={dirty} warn={warn} />
                      <PublishLinkIcon link={publishLink(platform)} />
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <main className="flex flex-col items-center justify-center bg-gray-100/70 px-4 py-8 sm:px-8">
            <PostPreview
              post={currentPost}
              orgName={campaign.tenant.name}
              profile={campaign.tenant}
              imageUrl={activeImageUrl}
              updatingImage={updatingImage}
              adVariants={
                currentPost.platform === "META_ADS"
                  ? adVariantsFor(currentPost)
                  : undefined
              }
            />
          </main>

          <aside className="order-first flex flex-col border-b border-gray-200 bg-white lg:sticky lg:top-16 lg:order-0 lg:h-[calc(100dvh-4rem)] lg:self-start lg:border-b-0 lg:border-l">
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-5">
              <div className="flex min-w-0 items-center gap-2">
                <PlatformIcon platform={currentPost.platform} />
                <span className="truncate font-semibold text-gray-900">
                  {platformLabel}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {currentDirty && (
                  <button
                    type="button"
                    onClick={() => revertPost(currentPost.id)}
                    title="Återställ till senast sparade version"
                    className={`${buttonGhost} ${buttonSm}`}
                  >
                    <Undo2 className="h-3 w-3" aria-hidden />
                    Ångra
                  </button>
                )}
                {currentPost.platform === "EMAIL" && (
                  <EmailHtmlActions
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
                      imageSrc: activeImageUrl,
                      logoSrc: campaign.tenant.avatarUrl,
                      website: campaign.tenant.website,
                    }}
                  />
                )}
                {renderPublish(currentPost, currentDirty)}
              </div>
            </div>
            {insights && isPublishPlatform(currentPost.platform) && (
              <PerformanceStrip
                campaignId={campaign.id}
                platform={currentPost.platform}
                insights={insights}
              />
            )}

            <div className="flex-1 divide-y divide-gray-200 overflow-y-auto">
              {currentHasImage && (
                <section className="space-y-3 p-5" aria-label="Bild">
                  <ErrorMessage message={imageError} />
                  {renderImageOptions(currentPost)}

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPromptOpen((v) => !v)}
                      aria-expanded={promptOpen}
                      className={`${buttonSecondary} ${buttonSm} ${
                        promptOpen
                          ? "border-pink-200! bg-pink-50! text-pink-700!"
                          : ""
                      }`}
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden />
                      Beskriv bild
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
                      title={`Ladda upp egen bild till Bild ${currentImageSlot}`}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      <ImageUp className="h-3.5 w-3.5" aria-hidden />
                      Ladda upp
                    </button>
                    {activeImageUrl && (
                      <a
                        href={activeImageUrl}
                        download={`${campaign.title
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")}-kampanj.png`}
                        className={`${buttonSecondary} ${buttonSm}`}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden />
                        Ladda ner
                      </a>
                    )}
                  </div>

                  {promptOpen && (
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleGenerateImage(currentPost.id, currentImageSlot);
                      }}
                    >
                      <input
                        type="text"
                        autoFocus
                        aria-label={`Beskriv en ny Bild ${currentImageSlot}`}
                        placeholder="t.ex. Produkten på ett ljust stenbord…"
                        value={imagePrompt}
                        onChange={(e) => setImagePrompt(e.target.value)}
                        className={inputSingleClass}
                      />
                      <button
                        type="submit"
                        disabled={updatingImage || !imagePrompt.trim()}
                        className={buttonSecondary}
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${updatingImage ? "animate-spin" : ""}`}
                          aria-hidden
                        />
                        Ersätt Bild {currentImageSlot}
                      </button>
                    </form>
                  )}
                </section>
              )}

              <section className="space-y-4 p-5" aria-label="Text">
                <ErrorMessage message={rewriteErrors[currentPost.id]} />
                <div className="space-y-3">
                  {renderTextOptions(currentPost)}
                  <AiRewriteBar
                    busy={!!rewriting[currentPost.id]}
                    onRewrite={(mode, text) =>
                      handleRewrite(currentPost, mode, text)
                    }
                    extraActions={
                      <CopyButton
                        text={() => buildCopyText(currentPost)}
                        label="Kopiera text"
                      />
                    }
                  />
                </div>

                <PostFields
                  post={currentPost}
                  disabled={!!rewriting[currentPost.id]}
                  onChange={(field, value) =>
                    updateField(currentPost.id, field, value)
                  }
                />
              </section>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
