import {
  avatarColor,
  textOn,
  type BrandProfileLike,
} from "@/lib/brandProfile";

export default function BrandAvatar({
  name,
  profile,
  className = "h-8 w-8 text-sm",
  shape = "rounded-full",
}: {
  name: string;
  profile?: BrandProfileLike | null;
  className?: string;
  shape?: string;
}) {
  if (profile?.avatarUrl) {
    return (
      <img
        src={profile.avatarUrl}
        alt=""
        aria-hidden
        className={`shrink-0 border border-gray-200 object-cover ${shape} ${className}`}
      />
    );
  }
  const bg = avatarColor(profile);
  return (
    <span
      aria-hidden
      style={{ backgroundColor: bg, color: textOn(bg) }}
      className={`flex shrink-0 items-center justify-center font-bold uppercase ${shape} ${className}`}
    >
      {name?.trim()[0] ?? "?"}
    </span>
  );
}
