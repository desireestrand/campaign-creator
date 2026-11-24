"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Platform } from "@prisma/client";
import {
  Bookmark,
  ChartNoAxesColumn,
  ChevronRight,
  Globe,
  Heart,
  ImageIcon,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  MoreVertical,
  Plus,
  Repeat2,
  Send,
  Share2,
  Share,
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

/** The post fields the previews show (saved or still being edited). */
export interface PreviewPost {
  platform: Platform;
  headline?: string | null;
  preheader?: string | null;
  bodyText: string;
  hashtags?: string | null;
  cta?: string | null;
  link?: string | null;
}

export interface PreviewProps {
  post: PreviewPost;
  /** Brand name shown as the sender/account. */
  orgName: string;
  profile: BrandProfileLike | null;
  imageUrl?: string | null;
  updatingImage?: boolean;
}

/** Mock-up of how the post looks on its platform. */
export default function PostPreview(props: PreviewProps) {
  switch (props.post.platform) {
    case "INSTAGRAM":
      return <InstagramPost {...props} />;
    case "FACEBOOK":
      return <FacebookPost {...props} />;
    case "LINKEDIN":
      return <LinkedInPost {...props} />;
    case "TIKTOK":
      return <TikTokPost {...props} />;
    case "GOOGLE_ADS":
      return <GoogleAd {...props} />;
    case "X":
      return <XPost {...props} />;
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
  /** Tailwind aspect class, e.g. "aspect-square". */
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
  /** Lines shown before "… mer". */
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

      {post.cta && (
        <div className="flex items-center justify-between border-b bg-[#0095f6] px-3 py-2.5 text-[14px] font-semibold text-white">
          {post.cta}
          <ChevronRight className="h-4 w-4" />
        </div>
      )}

      <div className="space-y-1.5 px-3 pb-4 pt-2.5">
        <div className="flex items-center gap-4">
          <Heart className="h-6 w-6" />
          <MessageCircle className="h-6 w-6 -scale-x-100" />
          <Send className="h-6 w-6" />
          <Bookmark className="ml-auto h-6 w-6" />
        </div>
        <Caption>
          <span className="mr-1 font-semibold">{handle}</span>
          {post.headline && `${post.headline}\n`}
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
            Sponsrad · <Globe className="h-3 w-3" />
          </div>
        </div>
        <MoreHorizontal className="h-5 w-5 text-[#65676b]" />
        <X className="h-5 w-5 text-[#65676b]" />
      </header>

      <div className="px-4 pb-3 pt-2">
        <Caption moreLabel="Visa mer" moreClass="text-[#050505] font-semibold">
          {post.bodyText}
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

      <div className="flex items-center gap-3 border-b bg-[#f0f2f5] px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] uppercase text-[#65676b]">
            {domainFor(profile, orgName)}
          </div>
          <div className="line-clamp-2 text-[16px] font-semibold leading-5">
            {post.headline || orgName}
          </div>
        </div>
        {post.cta && (
          <span className="shrink-0 rounded-md bg-[#e4e6eb] px-3 py-2 text-[15px] font-semibold">
            {post.cta}
          </span>
        )}
      </div>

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
          <div className="text-[12px] text-[rgba(0,0,0,0.6)]">Marknadsfört</div>
        </div>
        <MoreHorizontal className="h-5 w-5 text-[rgba(0,0,0,0.6)]" />
      </header>

      <div className="px-4 pb-2 pt-3">
        <Caption moreLabel="mer" moreClass="text-[rgba(0,0,0,0.6)]">
          {post.bodyText}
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

      <div className="flex items-center gap-3 bg-[#eef3f8] px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[14px] font-semibold">
            {post.headline || orgName}
          </div>
          <div className="text-[12px] text-[rgba(0,0,0,0.6)]">
            {domainFor(profile, orgName)}
          </div>
        </div>
        {post.cta && (
          <span className="shrink-0 rounded-full border border-[#0a66c2] px-4 py-1.5 text-[14px] font-semibold text-[#0a66c2]">
            {post.cta}
          </span>
        )}
      </div>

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
          <div className="font-semibold">@{handle}</div>
          <div className="mb-1 text-[12px] text-white/80">Sponsrad</div>
          <Caption lines={2} moreClass="text-white/90 font-semibold">
            {post.headline && `${post.headline} `}
            {post.bodyText}
            {post.hashtags && (
              <span className="font-semibold"> {post.hashtags}</span>
            )}
          </Caption>
        </div>
        {post.cta && (
          <div className="flex items-center justify-between rounded-md bg-[#fe2c55] px-3 py-2.5 text-[14px] font-semibold">
            {post.cta}
            <ChevronRight className="h-4 w-4" />
          </div>
        )}
      </div>
    </article>
  );
}

function GoogleAd({ post, orgName, profile }: PreviewProps) {
  const domain = domainFor(profile, orgName);
  const title = [post.headline || orgName, post.cta]
    .filter(Boolean)
    .join(" | ");
  return (
    <article
      className={`${frame} max-w-150 rounded-lg border border-gray-200 px-5 py-4 font-[arial,sans-serif] text-[14px] leading-5.5 text-[#4d5156]`}
    >
      <div
        className="mb-1 inline-flex rounded px-1.5 py-0.5 text-[14px] font-bold"
        style={
          profile?.brandColors?.[0]
            ? {
                backgroundColor: profile.brandColors[0],
                color: textOn(profile.brandColors[0]),
              }
            : { backgroundColor: "#f3f4f6", color: "#202124" }
        }
      >
        Sponsrad
      </div>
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
      <h3 className="mt-2 line-clamp-2 text-[20px] leading-6.5 text-[#1a0dab] hover:underline">
        {title}
      </h3>
      <p className="mt-1 line-clamp-2 wrap-break-word">{post.bodyText}</p>
    </article>
  );
}

function XPost({
  post,
  orgName,
  profile,
  imageUrl,
  updatingImage,
}: PreviewProps) {
  const handle = handleFor(profile, "x", orgName);
  const actions = [MessageCircle, Repeat2, Heart, ChartNoAxesColumn];
  return (
    <article
      className={`${frame} max-w-150 rounded-2xl border border-gray-200 px-4 py-3 text-[15px] leading-5 text-[#0f1419]`}
    >
      <div className="flex gap-3">
        <BrandAvatar name={orgName} profile={profile} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <header className="flex items-center gap-1 text-[15px]">
            <span className="truncate font-bold">{orgName}</span>
            <span className="truncate text-[#536471]">@{handle}</span>
            <span className="ml-auto shrink-0 text-[13px] text-[#536471]">
              Annons
            </span>
            <MoreHorizontal className="h-4 w-4 shrink-0 text-[#536471]" />
          </header>

          <div className="mt-0.5 whitespace-pre-line wrap-break-word">
            {post.bodyText}
            {post.hashtags && (
              <span className="text-[#1d9bf0]"> {post.hashtags}</span>
            )}
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl border">
            <div className="relative">
              <PostImage
                imageUrl={imageUrl}
                orgName={orgName}
                updatingImage={updatingImage}
                aspect="aspect-[1.91/1]"
              />
              <span className="absolute bottom-3 left-3 max-w-[85%] truncate rounded bg-black/75 px-1.5 py-0.5 text-[13px] text-white">
                {post.headline || post.cta || orgName}
              </span>
            </div>
          </div>
          <div className="mt-1 text-[13px] text-[#536471]">
            Från {domainFor(profile, orgName)}
          </div>

          <div className="mt-3 flex items-center justify-between text-[13px] text-[#536471]">
            {actions.map((Icon, i) => (
              <Icon key={i} className="h-4 w-4" />
            ))}
            <span className="flex items-center gap-3">
              <Bookmark className="h-4 w-4" />
              <Share className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>
    </article>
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
            <span className="shrink-0 text-[12px] font-bold">09:41</span>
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
        Textmeddelande · Idag 09:41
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
