"use client";

import { useMemo, useState } from "react";
import { Megaphone } from "lucide-react";
import CampaignCard, {
  type CampaignCardData,
} from "@/components/campaigns/CampaignCard";
import SearchInput from "@/components/ui/SearchInput";
import Select from "@/components/ui/Select";
import { cardClass, iconTile, mutedText } from "@/utils/styles";

type SortKey = "newest" | "oldest" | "name";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "newest", label: "Senast skapade" },
  { key: "oldest", label: "Äldst skapade" },
  { key: "name", label: "Namn A–Ö" },
];

const SORT_VALUES: Record<SortKey, (c: CampaignCardData) => number | string> = {
  newest: (c) => new Date(c.createdAt).getTime(),
  oldest: (c) => new Date(c.createdAt).getTime(),
  name: (c) => c.title,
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
    const matches = campaigns.filter((c) => {
      if (!q) return true;
      return (
        c.title.toLocaleLowerCase("sv").includes(q) ||
        c.prompt.toLocaleLowerCase("sv").includes(q)
      );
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

  if (campaigns.length === 0) {
    return (
      <div
        className={`${cardClass} flex flex-col items-center gap-3 border-dashed px-6 py-16 text-center`}
      >
        <div className={iconTile}>
          <Megaphone className="h-5 w-5" aria-hidden />
        </div>
        <p className="text-sm font-semibold text-gray-900">Inga kampanjer än</p>
      </div>
    );
  }

  return (
    <section className="space-y-4 text-xs" aria-label="Dina kampanjer">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Sök kampanj…"
        />
        <Select
          aria-label="Sortera kampanjer"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          className="self-start sm:w-44 sm:self-auto"
        >
          {SORTS.map((sort) => (
            <option key={sort.key} value={sort.key}>
              {sort.label}
            </option>
          ))}
        </Select>
      </div>

      {visibleCampaigns.length === 0 ? (
        <div className={`${cardClass} px-6 py-12 text-center ${mutedText}`}>
          Inga kampanjer matchar sökningen.
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
          {visibleCampaigns.map((campaign) => (
            <CampaignCard key={campaign.id} campaign={campaign} />
          ))}
        </ul>
      )}
    </section>
  );
}
