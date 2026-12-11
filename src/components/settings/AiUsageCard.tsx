import { Gauge } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import Notice from "@/components/ui/Notice";
import UsageBar, { usageLevel } from "@/components/ui/UsageBar";
import type { AiUsageView } from "@/validators/aiValidator";
import { formatDayMonth, formatMonth, formatNumber } from "@/utils/format";
import {
  badgeAccent,
  cardClass,
  mutedText,
  textData,
} from "@/utils/styles";

export default function AiUsageCard({ usage }: { usage: AiUsageView }) {
  const limit = usage.hasCustomAiKey ? null : usage.limit;
  const used =
    limit === null
      ? usage.textTokens + usage.imageTokens
      : usage.platformTokens;
  const resetsOn = formatDayMonth(usage.periodEnd);

  const rows = [
    { label: "Text", value: usage.textTokens },
    { label: "Bilder", value: usage.imageTokens },
    ...(usage.ownKeyTokens > 0
      ? [{ label: "Egen nyckel", value: usage.ownKeyTokens }]
      : []),
  ];

  return (
    <section className={`${cardClass} overflow-hidden text-xs`}>
      <CardHeader
        title="Förbrukning"
        icon={Gauge}
        action={
          <span className={badgeAccent}>{formatMonth(usage.periodStart)}</span>
        }
      />

      <div className="divide-y divide-gray-200">
        {usageLevel(used, limit) === "exceeded" && (
          <div className="px-6 py-4">
            <Notice tone="error">Gränsen är nådd till {resetsOn}.</Notice>
          </div>
        )}

        <div className="space-y-3 p-6">
          <p className="text-base font-semibold tabular-nums text-gray-900">
            {formatNumber(used)}
            <span className="font-normal">
              {limit !== null && ` / ${formatNumber(limit)}`} tokens
            </span>
          </p>
          {limit !== null && (
            <UsageBar used={used} limit={limit} label="Andel av AI-gränsen" />
          )}
          <p className={mutedText}>Nollställs {resetsOn}</p>
        </div>

        <dl className="divide-y divide-gray-200">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between px-6 py-3"
            >
              <dt className={mutedText}>{row.label}</dt>
              <dd className={textData}>{formatNumber(row.value)} tokens</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
