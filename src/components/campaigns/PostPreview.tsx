"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Platform, Variant } from "@prisma/client";
import {
  Bookmark,
  Camera,
  ChevronRight,
  ChevronUp,
  Globe,
  Heart,
  ImageIcon,
  LayoutGrid,
  Link,
  Loader2,
  MessageCircle,
  MessageSquareText,
  MoreHorizontal,
  MoreVertical,
  Music2,
  Plus,
  Repeat2,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  avatarColor,
  domainFor,
  emailFor,
  handleFor,
  textOn,
  type BrandProfileLike,
} from "@/lib/brandProfile";
import BrandAvatar from "@/components/ui/BrandAvatar";
import SegmentedControl from "@/components/ui/SegmentedControl";

interface PreviewPost {
  platform: Platform;
  headline?: string | null;
  preheader?: string | null;
  description?: string | null;
  bodyText: string;
  hashtags?: string | null;
  cta?: string | null;
  link?: string | null;
}

/** Both text and image versions of a Meta ad, for the A/B matrix preview. */
export interface AdVariants {
  text: Record<Variant, PreviewPost | null>;
  image: Record<Variant, string | null>;
  activeText: Variant;
  activeImage: Variant;
}

interface PreviewProps {
  post: PreviewPost;
  orgName: string;
  profile: BrandProfileLike | null;
  imageUrl?: string | null;
  updatingImage?: boolean;
  adVariants?: AdVariants;
}

export default function PostPreview(props: PreviewProps) {
  switch (props.post.platform) {
    case "INSTAGRAM":
      return <InstagramPost {...props} />;
    case "FACEBOOK":
      return <FacebookPost {...props} />;
    case "THREADS":
      return <ThreadsPost {...props} />;
    case "LINKEDIN":
      return <LinkedInPost {...props} />;
    case "TIKTOK":
      return <TikTokPost {...props} />;
    case "YOUTUBE":
      return <YouTubeCommunityPost {...props} />;
    case "GOOGLE_ADS":
      return <GoogleAd {...props} />;
    case "META_ADS":
      return <MetaAd {...props} />;
    case "EMAIL":
      return <EmailPreview {...props} />;
    case "SMS":
      return <SmsPreview {...props} />;
    default:
      return null;
  }
}

function PostImage({
  imageUrl,
  orgName,
  updatingImage,
  aspect,
  dark = false,
}: {
  imageUrl?: string | null;
  orgName: string;
  updatingImage?: boolean;
  aspect: string;
  dark?: boolean;
}) {
  return (
    <div
      className={`relative w-full overflow-hidden ${aspect} ${
        dark ? "bg-neutral-800" : "bg-gray-100"
      }`}
    >
      {imageUrl ? (
        <img
          src={imageUrl ?? undefined}
          alt={orgName}
          className={`h-full w-full object-cover transition ${
            updatingImage ? "opacity-40 blur-sm" : ""
          }`}
        />
      ) : (
        <div
          className={`flex h-full w-full flex-col items-center justify-center gap-2 text-sm ${
            dark ? "text-neutral-500" : "text-gray-400"
          }`}
        >
          <ImageIcon className="h-10 w-10" />
          Ingen bild än
        </div>
      )}
      {updatingImage && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin" />
          Uppdaterar bild…
        </div>
      )}
    </div>
  );
}

function Caption({
  children,
  lines = 3,
  moreLabel = "mer",
  moreClass = "text-gray-500",
}: {
  children: ReactNode;
  lines?: 2 | 3;
  moreLabel?: string;
  moreClass?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  });

  return (
    <div>
      <div
        ref={ref}
        className={`whitespace-pre-line wrap-break-word ${
          open ? "" : lines === 2 ? "line-clamp-2" : "line-clamp-3"
        }`}
      >
        {children}
      </div>
      {(overflows || open) && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`mt-0.5 text-inherit font-medium hover:underline ${moreClass}`}
        >
          {open ? "visa mindre" : `… ${moreLabel}`}
        </button>
      )}
    </div>
  );
}

const URL_PATTERN = /((?:https?:\/\/|www\.)[^\s]+|\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\/[^\s]*)/gi;

/** Text with web addresses styled as links, as Facebook renders them. */
function Linkified({ text, className }: { text: string; className: string }) {
  return text.split(URL_PATTERN).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className={className}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

const frame =
  "w-full overflow-hidden bg-white text-left font-[system-ui,-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,Helvetica,Arial,sans-serif] antialiased";

function InstagramPost({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  const handle = handleFor(profile, "instagram", orgName);
  return (
    <article
      className={`${frame} max-w-105 rounded-lg border border-gray-200 text-[14px] leading-4.5 text-[#262626]`}
    >
      <header className="flex items-center gap-2.5 px-3 py-2.5">
        <span className="rounded-full bg-linear-to-tr from-amber-400 via-pink-500 to-purple-600 p-0.5">
          <span className="block rounded-full bg-white p-0.5">
            <BrandAvatar
              name={orgName}
              profile={profile}
              className="h-7 w-7 text-xs"
            />
          </span>
        </span>
        <div className="min-w-0 flex-1 truncate text-[14px] font-semibold leading-tight">
          {handle}
        </div>
        <MoreHorizontal className="h-5 w-5" />
      </header>

      <PostImage
        imageUrl={imageUrl}
        orgName={orgName}
        updatingImage={updatingImage}
        aspect="aspect-[4/5]"
      />

      <div className="space-y-1.5 px-3 pb-4 pt-2.5">
        <div className="flex items-center gap-4">
          <Heart className="h-6 w-6" />
          <MessageCircle className="h-6 w-6 -scale-x-100" />
          <Send className="h-6 w-6" />
          <Bookmark className="ml-auto h-6 w-6" />
        </div>
        <Caption>
          <span className="mr-1 font-semibold">{handle}</span>
          {post.bodyText}
          {post.hashtags && (
            <>
              {"\n"}
              <span className="text-[#00376b]">{post.hashtags}</span>
            </>
          )}
        </Caption>
      </div>
    </article>
  );
}

function FacebookPost({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  return (
    <article
      className={`${frame} max-w-125 rounded-lg border border-gray-200 text-[15px] leading-5 text-[#050505]`}
    >
      <header className="flex items-start gap-2 px-4 pt-3">
        <BrandAvatar name={orgName} profile={profile} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold">{orgName}</div>
          <div className="flex items-center gap-1 text-[13px] text-[#65676b]">
            <Globe className="h-3 w-3" />
          </div>
        </div>
        <MoreHorizontal className="h-5 w-5 text-[#65676b]" />
        <X className="h-5 w-5 text-[#65676b]" />
      </header>

      <div className="px-4 pb-3 pt-2">
        <Caption moreLabel="Visa mer" moreClass="text-[#050505] font-semibold">
          <Linkified text={post.bodyText} className="text-[#0064d1]" />
          {post.hashtags && (
            <>
              {"\n"}
              <span className="text-[#0064d1]">{post.hashtags}</span>
            </>
          )}
        </Caption>
      </div>

      <PostImage
        imageUrl={imageUrl}
        orgName={orgName}
        updatingImage={updatingImage}
        aspect="aspect-square"
      />

      <div className="mx-4 grid grid-cols-3 border-t py-1 text-[15px] font-semibold text-[#65676b]">
        {(
          [
            [ThumbsUp, "Gilla"],
            [MessageCircle, "Kommentera"],
            [Share2, "Dela"],
          ] as [LucideIcon, string][]
        ).map(([Icon, label]) => (
          <span
            key={label}
            className="flex items-center justify-center gap-2 py-1.5"
          >
            <Icon className="h-5 w-5" />
            <span className="max-[380px]:sr-only">{label}</span>
          </span>
        ))}
      </div>
    </article>
  );
}

function LinkedInPost({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  return (
    <article
      className={`${frame} max-w-138.75 rounded-lg border border-gray-200 text-[14px] leading-5 text-[rgba(0,0,0,0.9)]`}
    >
      <header className="flex items-start gap-2 px-4 pt-3">
        <BrandAvatar
          name={orgName}
          profile={profile}
          className="h-12 w-12 text-lg"
          shape="rounded"
        />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[14px] font-semibold">{orgName}</div>
          <div className="text-[12px] text-[rgba(0,0,0,0.6)]">Följare</div>
          <div className="flex items-center gap-1 text-[12px] text-[rgba(0,0,0,0.6)]">
            <Globe className="h-3 w-3" />
          </div>
        </div>
        <MoreHorizontal className="h-5 w-5 text-[rgba(0,0,0,0.6)]" />
      </header>

      <div className="px-4 pb-2 pt-3">
        <Caption moreLabel="mer" moreClass="text-[rgba(0,0,0,0.6)]">
          <Linkified text={post.bodyText} className="font-semibold text-[#0a66c2]" />
          {post.hashtags && (
            <>
              {"\n\n"}
              <span className="font-semibold text-[#0a66c2]">
                {post.hashtags}
              </span>
            </>
          )}
        </Caption>
      </div>

      <PostImage
        imageUrl={imageUrl}
        orgName={orgName}
        updatingImage={updatingImage}
        aspect="aspect-[1.91/1]"
      />

      <div className="mx-3 grid grid-cols-4 border-t py-1 text-[14px] font-semibold text-[rgba(0,0,0,0.6)]">
        {(
          [
            [ThumbsUp, "Gilla"],
            [MessageCircle, "Kommentera"],
            [Repeat2, "Reposta"],
            [Send, "Skicka"],
          ] as [LucideIcon, string][]
        ).map(([Icon, label]) => (
          <span
            key={label}
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[12px] sm:flex-row sm:gap-1.5 sm:text-[14px]"
          >
            <Icon className="h-5 w-5" />
            <span className="max-[420px]:sr-only">{label}</span>
          </span>
        ))}
      </div>
    </article>
  );
}

function TikTokPost({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  const handle = handleFor(profile, "tiktok", orgName);
  const actions = [Heart, MessageCircle, Bookmark, Share2];
  return (
    <article
      className={`${frame} relative max-w-85 rounded-2xl bg-black text-white`}
    >
      <PostImage
        imageUrl={imageUrl}
        orgName={orgName}
        updatingImage={updatingImage}
        aspect="aspect-[9/16]"
        dark
      />
      <div className="absolute bottom-28 right-2 flex flex-col items-center gap-5">
        <div className="relative mb-2">
          <BrandAvatar
            name={orgName}
            profile={profile}
            className="h-11 w-11 border-2 border-white"
          />
          <span className="absolute -bottom-2 left-1/2 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full bg-[#fe2c55]">
            <Plus className="h-3 w-3" />
          </span>
        </div>
        {actions.map((Icon, i) => (
          <Icon key={i} className="h-7 w-7 fill-white" />
        ))}
      </div>

      <div className="absolute inset-x-0 bottom-0 space-y-2 bg-linear-to-t from-black/80 via-black/50 to-transparent px-3 pb-3 pt-16 text-[14px] leading-4.5">
        <div className="pr-14">
          <div className="mb-1 font-semibold">@{handle}</div>
          <Caption lines={2} moreClass="text-white/90 font-semibold">
            {post.bodyText}
            {post.hashtags && (
              <span className="font-semibold"> {post.hashtags}</span>
            )}
          </Caption>
        </div>
      </div>
    </article>
  );
}

function GoogleAd({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  const domain = domainFor(profile, orgName);
  const title = [post.headline || orgName, post.cta]
    .filter(Boolean)
    .join(" | ");
  return (
    <article
      className={`${frame} max-w-150 rounded-lg border border-gray-200 px-5 py-4 font-[arial,sans-serif] text-[14px] leading-5.5 text-[#4d5156]`}
    >
      <div className="mb-2 text-[14px] font-bold text-[#202124]">Sponsrad</div>
      <div className="flex items-center gap-3">
        <BrandAvatar
          name={orgName}
          profile={profile}
          className="h-7 w-7 border text-[12px]"
        />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[14px] text-[#202124]">{orgName}</div>
          <div className="flex items-center gap-1 truncate text-[12px] text-[#4d5156]">
            https://www.{domain}
            <MoreVertical className="h-3.5 w-3.5 shrink-0" />
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[20px] leading-6.5 text-[#1a0dab] hover:underline">
            {title}
          </h3>
          <p className="mt-1 line-clamp-3 wrap-break-word">{post.bodyText}</p>
        </div>
        {imageUrl && (
          <div className="w-23 shrink-0 overflow-hidden rounded-lg sm:w-26">
            <PostImage
              imageUrl={imageUrl}
              orgName={orgName}
              updatingImage={updatingImage}
              aspect="aspect-square"
            />
          </div>
        )}
      </div>
    </article>
  );
}

function ThreadsPost({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  const handle = handleFor(profile, "threads", orgName);
  const actions = [Heart, MessageCircle, Repeat2, Send];
  return (
    <article
      className={`${frame} max-w-150 rounded-2xl border border-gray-200 px-4 py-3 text-[15px] leading-5 text-black`}
    >
      <div className="flex gap-3">
        <BrandAvatar name={orgName} profile={profile} className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <header className="flex items-center gap-1.5 text-[15px]">
            <span className="truncate font-semibold">{handle}</span>
            <MoreHorizontal className="ml-auto h-5 w-5 shrink-0" />
          </header>

          <div className="mt-0.5 whitespace-pre-line wrap-break-word">
            {post.bodyText}
          </div>
          {post.hashtags && (
            <div className="mt-1 text-[#999]">{post.hashtags}</div>
          )}

          <div className="mt-2.5 overflow-hidden rounded-lg border border-gray-200">
            <PostImage
              imageUrl={imageUrl}
              orgName={orgName}
              updatingImage={updatingImage}
              aspect="aspect-[4/5]"
            />
          </div>

          <div className="mt-3 flex items-center gap-5">
            {actions.map((Icon, i) => (
              <Icon key={i} className="h-5 w-5" />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

function YouTubeCommunityPost({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  return (
    <article
      className={`${frame} max-w-150 rounded-xl border border-gray-200 p-4 font-[Roboto,Arial,sans-serif] text-[14px] leading-5 text-[#0f0f0f]`}
    >
      <div className="flex gap-3">
        <BrandAvatar name={orgName} profile={profile} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <header className="flex items-center gap-1.5 text-[13px]">
            <span className="truncate font-medium">{orgName}</span>
            <MoreVertical className="ml-auto h-5 w-5 shrink-0" />
          </header>

          <div className="mt-1">
            <Caption moreLabel="Läs mer" moreClass="text-[#606060]">
              {post.bodyText}
              {post.hashtags && (
                <>
                  {"\n"}
                  <span className="text-[#065fd4]">{post.hashtags}</span>
                </>
              )}
            </Caption>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl">
            <PostImage
              imageUrl={imageUrl}
              orgName={orgName}
              updatingImage={updatingImage}
              aspect="aspect-square"
            />
          </div>

          <div className="mt-2 flex items-center gap-4 text-[12px] text-[#606060]">
            <ThumbsUp className="h-5 w-5 text-[#0f0f0f]" />
            <ThumbsDown className="h-5 w-5 text-[#0f0f0f]" />
            <MessageSquareText className="h-5 w-5 text-[#0f0f0f]" />
          </div>
        </div>
      </div>
    </article>
  );
}

const META_PLACEMENTS: {
  label: string;
  short: string;
  Preview: (props: PreviewProps) => ReactNode;
}[] = [
  { label: "Facebook-flöde", short: "FB-flöde", Preview: FacebookFeedAd },
  { label: "Instagram-flöde", short: "IG-flöde", Preview: InstagramFeedAd },
  { label: "Instagram Stories", short: "IG Stories", Preview: InstagramStoryAd },
  { label: "Instagram Reels", short: "Reels", Preview: InstagramReelAd },
  { label: "Facebook Stories", short: "FB Stories", Preview: FacebookStoryAd },
];

const VARIANTS: Variant[] = ["A", "B"];

/**
 * Text × image matrix for Meta Ads. The switcher only changes what the preview
 * shows; it starts on (and follows) the editor's selected text and image.
 */
function MetaAd(props: PreviewProps) {
  const ad = props.adVariants;
  const [text, setText] = useState<Variant | null>(null);
  const [image, setImage] = useState<Variant | null>(null);
  const [compare, setCompare] = useState(false);
  const [placement, setPlacement] = useState(0);

  if (!ad) return <MetaPlacements {...props} />;

  const hasText = (v: Variant) => !!ad.text[v];
  const hasImage = (v: Variant) => v === "A" || !!ad.image[v];
  const shownText = text && hasText(text) ? text : ad.activeText;
  const shownImage = image && hasImage(image) ? image : ad.activeImage;
  const propsFor = (t: Variant, i: Variant): PreviewProps => ({
    ...props,
    post: ad.text[t] ?? props.post,
    imageUrl: ad.image[i],
  });
  const combos = VARIANTS.filter(hasText).flatMap((t) =>
    VARIANTS.filter(hasImage).map((i) => ({ t, i })),
  );
  const { Preview } = META_PLACEMENTS[placement];

  return (
    <div
      className={`flex w-full flex-col items-center gap-8 ${compare ? "max-w-5xl" : "max-w-125"}`}
    >
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        {compare ? (
          <SegmentedControl
            label="Placering"
            value={String(placement)}
            onChange={(v) => setPlacement(Number(v))}
            options={META_PLACEMENTS.map((p, idx) => ({
              value: String(idx),
              label: p.short,
            }))}
          />
        ) : (
          <>
            <SegmentedControl
              label="Text"
              value={shownText}
              onChange={setText}
              options={VARIANTS.map((v) => ({
                value: v,
                label: `Text ${v}`,
                disabled: !hasText(v),
              }))}
            />
            <SegmentedControl
              label="Bild"
              value={shownImage}
              onChange={setImage}
              options={VARIANTS.map((v) => ({
                value: v,
                label: `Bild ${v}`,
                disabled: !hasImage(v),
              }))}
            />
          </>
        )}
        <button
          type="button"
          aria-pressed={compare}
          disabled={combos.length < 2}
          onClick={() => setCompare((c) => !c)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition disabled:opacity-40 ${
            compare
              ? "border-pink-200 bg-pink-50 text-pink-700"
              : "border-gray-200 bg-white text-gray-600 hover:text-gray-900"
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
          Jämför alla ({combos.length === 4 ? "2×2" : combos.length})
        </button>
      </div>

      {compare ? (
        <div className="grid w-full gap-8 sm:grid-cols-2">
          {combos.map(({ t, i }) => (
            <section
              key={`${t}${i}`}
              aria-label={`Text ${t} och bild ${i}`}
              className="flex flex-col items-center gap-2.5"
            >
              <h3 className="text-xs font-medium tracking-wide text-gray-500 uppercase">
                Text {t} + Bild {i}
              </h3>
              <Preview {...propsFor(t, i)} />
            </section>
          ))}
        </div>
      ) : (
        <MetaPlacements {...propsFor(shownText, shownImage)} />
      )}
    </div>
  );
}

function MetaPlacements(props: PreviewProps) {
  return (
    <div className="flex w-full max-w-125 flex-col items-center gap-10">
      {META_PLACEMENTS.map(({ label, Preview }) => (
        <section
          key={label}
          aria-label={label}
          className="flex w-full flex-col items-center gap-2.5"
        >
          <h3 className="text-xs font-medium tracking-wide text-gray-500 uppercase">
            {label}
          </h3>
          <Preview {...props} />
        </section>
      ))}
    </div>
  );
}

const ctaLabel = (post: PreviewPost) => post.cta || "Läs mer";

function FacebookFeedAd({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  return (
    <article
      className={`${frame} max-w-125 rounded-lg border border-gray-200 text-[15px] leading-5 text-[#050505] shadow-sm`}
    >
      <header className="flex items-start gap-2 px-4 pt-3">
        <BrandAvatar name={orgName} profile={profile} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold">{orgName}</div>
          <div className="flex items-center gap-1 text-[13px] text-[#65676b]">
            Sponsrad · <Globe className="h-3 w-3" />
          </div>
        </div>
        <MoreHorizontal className="h-5 w-5 text-[#65676b]" />
        <X className="h-5 w-5 text-[#65676b]" />
      </header>

      <div className="px-4 pb-3 pt-2">
        <Caption moreLabel="Visa mer" moreClass="text-[#050505] font-semibold">
          {post.bodyText}
        </Caption>
      </div>

      <PostImage
        imageUrl={imageUrl}
        orgName={orgName}
        updatingImage={updatingImage}
        aspect="aspect-square"
      />

      <div className="flex items-center gap-3 bg-[#f0f2f5] px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] uppercase text-[#65676b]">
            {domainFor(profile, orgName)}
          </div>
          <div className="line-clamp-2 text-[16px] font-semibold leading-5">
            {post.headline || orgName}
          </div>
          {post.description && (
            <div className="truncate text-[14px] text-[#65676b]">
              {post.description}
            </div>
          )}
        </div>
        <span className="shrink-0 rounded-md bg-[#e4e6eb] px-3 py-2 text-[15px] font-semibold">
          {ctaLabel(post)}
        </span>
      </div>


      <div className="mx-4 grid grid-cols-3 border-t border-gray-200 py-1 text-[15px] font-semibold text-[#65676b]">
        {(
          [
            [ThumbsUp, "Gilla"],
            [MessageCircle, "Kommentera"],
            [Share2, "Dela"],
          ] as [LucideIcon, string][]
        ).map(([Icon, label]) => (
          <span
            key={label}
            className="flex items-center justify-center gap-2 py-1.5"
          >
            <Icon className="h-5 w-5" />
            <span className="max-[380px]:sr-only">{label}</span>
          </span>
        ))}
      </div>
    </article>
  );
}

function InstagramFeedAd({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  const handle = handleFor(profile, "instagram", orgName);
  return (
    <article
      className={`${frame} max-w-105 rounded-lg border border-gray-200 text-[14px] leading-4.5 text-[#262626] shadow-sm`}
    >
      <header className="flex items-center gap-2.5 px-3 py-2.5">
        <BrandAvatar
          name={orgName}
          profile={profile}
          className="h-8 w-8 text-xs"
        />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[14px] font-semibold">{handle}</div>
          <div className="text-[12px]">Sponsrad</div>
        </div>
        <MoreHorizontal className="h-5 w-5" />
      </header>

      <PostImage
        imageUrl={imageUrl}
        orgName={orgName}
        updatingImage={updatingImage}
        aspect="aspect-[4/5]"
      />

      <div className="flex items-center justify-between bg-[#0095f6] px-3 py-3 text-[14px] font-semibold text-white">
        {ctaLabel(post)}
        <ChevronRight className="h-4 w-4" />
      </div>

      <div className="space-y-2 px-3 pb-4 pt-3">
        <div className="flex items-center gap-4">
          <Heart className="h-6 w-6" />
          <MessageCircle className="h-6 w-6 -scale-x-100" />
          <Send className="h-6 w-6" />
          <Bookmark className="ml-auto h-6 w-6" />
        </div>
        <Caption>
          <span className="mr-1 font-semibold">{handle}</span>
          {post.bodyText}
        </Caption>
      </div>
    </article>
  );
}

function FullScreenAd({
  imageUrl,
  orgName,
  updatingImage,
  children,
}: Pick<PreviewProps, "imageUrl" | "orgName" | "updatingImage"> & {
  children: ReactNode;
}) {
  return (
    <article
      className={`${frame} relative max-w-72 overflow-hidden rounded-[1.25rem] bg-black text-white shadow-md`}
    >
      <PostImage
        imageUrl={imageUrl}
        orgName={orgName}
        updatingImage={updatingImage}
        aspect="aspect-[9/16]"
        dark
      />
      {children}
    </article>
  );
}

function StoryHeader({
  name,
  orgName,
  profile,
}: {
  name: string;
  orgName: string;
  profile: BrandProfileLike | null;
}) {
  return (
    <div className="absolute inset-x-0 top-0 space-y-3 bg-linear-to-b from-black/45 to-transparent px-2.5 pb-10 pt-2">
      <div className="flex gap-1">
        <span className="h-0.5 flex-1 rounded-full bg-white" />
        <span className="h-0.5 flex-1 rounded-full bg-white/40" />
      </div>
      <div className="flex items-center gap-2 text-[13px]">
        <BrandAvatar
          name={orgName}
          profile={profile}
          className="h-8 w-8 text-xs ring-1 ring-white/60"
        />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate font-semibold">{name}</div>
          <div className="text-[11px] text-white/85">Sponsrad</div>
        </div>
        <MoreHorizontal className="h-5 w-5" />
        <X className="h-5 w-5" />
      </div>
    </div>
  );
}

function StoryFooter({
  post,
  rounded,
}: {
  post: PreviewPost;
  rounded: "full" | "lg";
}) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-linear-to-t from-black/75 via-black/30 to-transparent px-5 pb-5 pt-16">
      <p className="line-clamp-3 text-center text-[13px] leading-4.5 drop-shadow">
        {post.bodyText}
      </p>
      <span
        className={`flex items-center gap-1.5 bg-white px-4 py-2 text-[13px] font-semibold text-[#262626] shadow ${
          rounded === "full" ? "rounded-full" : "w-full justify-center rounded-lg"
        }`}
      >
        {rounded === "full" ? (
          <Link className="h-3.5 w-3.5 text-[#0095f6]" />
        ) : (
          <ChevronUp className="h-4 w-4" />
        )}
        {ctaLabel(post)}
      </span>
    </div>
  );
}

function InstagramStoryAd(props: PreviewProps) {
  const { post, orgName, profile } = props;
  return (
    <FullScreenAd {...props}>
      <StoryHeader
        name={handleFor(profile, "instagram", orgName)}
        orgName={orgName}
        profile={profile}
      />
      <StoryFooter post={post} rounded="full" />
    </FullScreenAd>
  );
}

function FacebookStoryAd(props: PreviewProps) {
  const { post, orgName, profile } = props;
  return (
    <FullScreenAd {...props}>
      <StoryHeader name={orgName} orgName={orgName} profile={profile} />
      <StoryFooter post={post} rounded="lg" />
    </FullScreenAd>
  );
}

function InstagramReelAd(props: PreviewProps) {
  const { post, orgName, profile } = props;
  const handle = handleFor(profile, "instagram", orgName);
  const actions = [Heart, MessageCircle, Send];
  return (
    <FullScreenAd {...props}>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-linear-to-b from-black/40 to-transparent px-3.5 pb-8 pt-3 text-[17px] font-bold">
        Reels
        <Camera className="h-5 w-5" />
      </div>

      <div className="absolute bottom-28 right-2.5 flex flex-col items-center gap-4 text-[11px] font-medium">
        {actions.map((Icon, i) => (
          <Icon key={i} className="h-6 w-6" />
        ))}
        <MoreHorizontal className="h-5 w-5" />
      </div>

      <div className="absolute inset-x-0 bottom-0 space-y-2.5 bg-linear-to-t from-black/80 via-black/40 to-transparent px-3 pb-3 pt-20 text-[13px] leading-4.5">
        <div className="space-y-1.5 pr-12">
          <div className="flex items-center gap-2">
            <BrandAvatar
              name={orgName}
              profile={profile}
              className="h-7 w-7 text-[10px]"
            />
            <span className="truncate font-semibold">{handle}</span>
            <span className="rounded-md border border-white/70 px-2 py-0.5 text-[12px] font-semibold">
              Följ
            </span>
          </div>
          <p className="line-clamp-2">{post.bodyText}</p>
          <div className="flex items-center gap-1.5 text-[12px] text-white/90">
            <Music2 className="h-3 w-3" />
            Sponsrad · Originalljud
          </div>
        </div>
        <div className="flex items-center justify-between rounded-md bg-[#0095f6] px-3 py-2.5 font-semibold">
          {ctaLabel(post)}
          <ChevronRight className="h-4 w-4" />
        </div>
      </div>
    </FullScreenAd>
  );
}

function EmailPreview({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  const sender = emailFor(profile, orgName);
  const brand = avatarColor(profile);
  const subject = post.headline || "(Inget ämne)";
  return (
    <div className="w-full max-w-150 space-y-3">
      <div
        className={`${frame} flex items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 text-[14px] text-[#202124]`}
      >
        <BrandAvatar
          name={orgName}
          profile={profile}
          className="h-9 w-9 text-[13px]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate font-bold">{orgName}</span>
          </div>
          <div className="truncate">
            <span className="font-bold">{subject}</span>
            {post.preheader && (
              <span className="text-[#5f6368]"> – {post.preheader}</span>
            )}
          </div>
        </div>
      </div>

      <article
        className={`${frame} rounded-lg border border-gray-200 text-[14px] leading-5.5 text-[#202124]`}
      >
        <header className="border-b border-gray-100 px-5 py-4">
          <h3 className="wrap-break-word text-[20px] leading-7">{subject}</h3>
          <div className="mt-3 flex items-center gap-3">
            <BrandAvatar
              name={orgName}
              profile={profile}
              className="h-8 w-8 text-[12px]"
            />
            <div className="min-w-0 leading-tight">
              <div className="truncate">
                <span className="font-bold">{orgName}</span>{" "}
                <span className="text-[12px] text-[#5f6368]">
                  &lt;{sender}&gt;
                </span>
              </div>
              <div className="text-[12px] text-[#5f6368]">till mig</div>
            </div>
          </div>
        </header>
        <PostImage
          imageUrl={imageUrl}
          orgName={orgName}
          updatingImage={updatingImage}
          aspect="aspect-[2/1]"
        />
        <div className="whitespace-pre-line wrap-break-word px-5 py-5">
          {post.bodyText}
        </div>
        {post.cta && (
          <div className="px-5 pb-6">
            <span
              style={{ backgroundColor: brand, color: textOn(brand) }}
              className="inline-block max-w-full truncate rounded-md px-6 py-3 text-[15px] font-bold"
            >
              {post.cta}
            </span>
          </div>
        )}
      </article>
    </div>
  );
}

function SmsPreview({ post, orgName, profile }: PreviewProps) {
  return (
    <article
      className={`${frame} max-w-95 rounded-4xl border border-gray-200 px-4 pb-6 pt-4 text-[15px] leading-5 text-black`}
    >
      <header className="flex flex-col items-center gap-1 border-b border-gray-100 pb-3">
        <BrandAvatar
          name={orgName}
          profile={profile}
          className="h-11 w-11 text-[18px]"
        />
        <span className="max-w-full truncate text-[12px] text-gray-900">
          {orgName}
        </span>
      </header>
      <div className="mt-3 text-center text-[11px] text-gray-500">
        Textmeddelande
      </div>
      <div className="mt-2 max-w-[80%] whitespace-pre-line wrap-break-word rounded-[18px] rounded-bl-sm bg-[#e9e9eb] px-3 py-2">
        {post.bodyText}
        {post.link && (
          <>
            {" "}
            <span className="break-all text-[#0a84ff] underline">
              {post.link}
            </span>
          </>
        )}
      </div>
    </article>
  );
}
