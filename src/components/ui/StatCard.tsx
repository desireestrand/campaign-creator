import Link from "next/link";
import { cardClass, mutedText } from "@/utils/styles";

export default function StatCard({
  label,
  value,
  href,
}: {
  label: string;
  value: number | string;
  href?: string;
}) {
  const body = (
    <>
      <dt className={`truncate text-xs ${mutedText}`}>{label}</dt>
      <dd className="text-xl font-bold tabular-nums sm:text-2xl">{value}</dd>
    </>
  );
  const box = `${cardClass} block min-w-0 space-y-1 px-4 py-3 sm:px-6 sm:py-5`;

  return href ? (
    <Link href={href} className={`${box} transition hover:border-gray-300`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
