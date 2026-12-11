export type UsageLevel = "ok" | "warning" | "exceeded";

export const WARNING_SHARE = 0.8;

export function usageLevel(used: number, limit: number | null): UsageLevel {
  if (limit === null) return "ok";
  if (used >= limit) return "exceeded";
  return used >= limit * WARNING_SHARE ? "warning" : "ok";
}

const FILL: Record<UsageLevel, string> = {
  ok: "bg-pink-600",
  warning: "bg-amber-500",
  exceeded: "bg-red-600",
};

export default function UsageBar({
  used,
  limit,
  label,
  className = "",
}: {
  used: number;
  limit: number;
  label: string;
  className?: string;
}) {
  const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className={`h-2 overflow-hidden rounded-full bg-gray-100 ${className}`}
    >
      <div
        className={`h-full rounded-full ${FILL[usageLevel(used, limit)]}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
