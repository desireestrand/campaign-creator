"use client";

import { useMemo, useState } from "react";
import { Megaphone } from "lucide-react";
import CampaignCard, {
  type CampaignCardData,
} from "@/components/campaigns/CampaignCard";
import SectionTitle from "@/components/ui/SectionTitle";
import SearchInput from "@/components/ui/SearchInput";
import { cardClass, inputClass, subtleText } from "@/utils/styles";

type SortKey = "newest" | "oldest" | "name";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "newest", label: "Senast skapade" },
  { key: "oldest", label: "Äldst skapade" },
  { key: "name", label: "Namn A–Ö" },
];

const SORT_VALUES: Record<SortKey, (c: CampaignCardData) => number | string> = {
  newest: (campaign) => new Date(campaign.createdAt).getTime(),
  oldest: (campaign) => new Date(campaign.createdAt).getTime(),
  name: (campaign) => campaign.title,
};

export default function CampaignList({
  campaigns,
}: {
  campaigns: CampaignCardData[];
}) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("newest");

  const visibleCampaigns = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("sv");
    const matches = campaigns.filter((campaign) => {
      const searchable = [
        campaign.title,
        campaign.prompt,
      ]
        .join(" ")
        .toLocaleLowerCase("sv");

      return !q || searchable.includes(q);
    });

    const valueFor = SORT_VALUES[sortBy];
    const direction = sortBy === "oldest" || sortBy === "name" ? 1 : -1;
    const collator = new Intl.Collator("sv");
    return [...matches].sort((a, b) => {
      const left = valueFor(a);
      const right = valueFor(b);
      const comparison =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : collator.compare(String(left), String(right));
      return direction * comparison;
    });
  }, [campaigns, query, sortBy]);

  return (
    <section className="space-y-4" aria-labelledby="campaigns-heading">
      <div id="campaigns-heading">
        <SectionTitle count={visibleCampaigns.length}>
          Dina kampanjer
        </SectionTitle>
      </div>

      {campaigns.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <SearchInput
            label="Sök på kampanj, målgrupp eller ton"
            value={query}
            onChange={setQuery}
            className="sm:w-80"
          />
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <span>Sortera</span>
            <select
              aria-label="Sortera kampanjer"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortKey)}
              className={`${inputClass} w-auto bg-white`}
            >
              {SORTS.map((sort) => (
                <option key={sort.key} value={sort.key}>
                  {sort.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {campaigns.length === 0 ? (
        <div
          className={`${cardClass} flex flex-col items-center gap-3 border-dashed px-6 py-14 text-center sm:py-16`}
        >
          <Megaphone className={`h-8 w-8 ${subtleText}`} />
          <p className="font-medium">Inga kampanjer än</p>
        </div>
      ) : visibleCampaigns.length === 0 ? (
        <div
          className={`${cardClass} px-6 py-14 text-center text-sm ${subtleText}`}
        >
          Inga kampanjer matchar din sökning.
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6">
          {visibleCampaigns.map((campaign) => (
            <CampaignCard key={campaign.id} campaign={campaign} />
          ))}
        </ul>
      )}
    </section>
  );
}
