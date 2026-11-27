import type { DailyCampaignStat } from "@/database/campaigns";
import { cardClass, mutedText } from "@/utils/styles";

export default function CampaignsChart({
  data,
}: {
  data: DailyCampaignStat[];
}) {
  const max = Math.max(...data.map((d) => d.count), 1);

  return (
    <div
      role="img"
      aria-label={`Skapade kampanjer senaste 7 dagarna: ${data
        .map((d) => `${d.label}: ${d.count}`)
        .join(", ")}`}
      className={`${cardClass} p-4 sm:p-5`}
    >
      <div className="grid h-32 grid-cols-7 items-end gap-2 border-b border-gray-200 px-1 pb-1.5 sm:gap-4 sm:px-2">
        {data.map((day, idx) => {
          const isToday = idx === data.length - 1;
          const heightPct =
            day.count === 0
              ? 4
              : Math.max(12, Math.round((day.count / max) * 100));

          return (
            <div
              key={day.date}
              className="flex h-full flex-col items-center justify-end"
            >
              <span
                className={`mb-1 text-xs tabular-nums ${
                  day.count > 0 ? "font-medium text-gray-900" : mutedText
                }`}
              >
                {day.count}
              </span>
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full max-w-10 rounded-t-md ${
                  day.count === 0
                    ? "bg-gray-100"
                    : isToday
                      ? "border border-pink-200 bg-pink-200"
                      : "border border-pink-100 bg-pink-50"
                }`}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-2 grid grid-cols-7 gap-2 px-1 text-center sm:gap-4 sm:px-2">
        {data.map((day, idx) => {
          const isToday = idx === data.length - 1;
          return (
            <span
              key={day.date}
              className={`block truncate text-xs capitalize ${
                isToday ? "font-bold text-gray-900" : mutedText
              }`}
            >
              {isToday ? "Idag" : day.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
