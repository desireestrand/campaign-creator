"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageIcon, Pencil, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { deleteCampaign } from "@/utils/campaignService";
import { AWARENESS } from "@/lib/campaignOptions";
import type { Awareness } from "@prisma/client";
import {
  buttonDangerSoft,
  buttonSecondary,
  buttonSm,
  cardClass,
  mutedText,
  subtleText,
} from "@/utils/styles";

export interface CampaignCardData {
  id: string;
  title: string;
  prompt: string;
  awareness: Awareness;
  imageUrl: string | null;
  createdAt: string | Date;
  _count: { posts: number };
}

export default function CampaignCard({
  campaign,
}: {
  campaign: CampaignCardData;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const editHref = `/editor/${campaign.id}`;

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteCampaign(campaign.id);
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Kunde inte radera kampanjen");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <li
        className={`${cardClass} flex items-start gap-4 p-5 transition hover:border-gray-300 sm:gap-5 sm:p-6`}
      >
        <Link href={editHref} tabIndex={-1} aria-hidden className="shrink-0">
          {campaign.imageUrl ? (
            <span className="relative block h-16 w-16 overflow-hidden rounded-lg border sm:h-20 sm:w-20">
              <Image
                src={campaign.imageUrl}
                alt=""
                fill
                sizes="80px"
                unoptimized={!campaign.imageUrl.startsWith("/")}
                className="object-cover"
              />
            </span>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-lg border bg-gray-100 sm:h-20 sm:w-20">
              <ImageIcon className={`h-6 w-6 ${subtleText}`} />
            </div>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h3 className="truncate font-semibold">
              <Link href={editHref} className="rounded hover:underline">
                {campaign.title}
              </Link>
            </h3>
            {AWARENESS[campaign.awareness] && (
              <span className="max-w-48 truncate rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-600">
                {AWARENESS[campaign.awareness].label}
              </span>
            )}
          </div>

          <p
            className={`mt-2 line-clamp-2 text-sm leading-relaxed ${mutedText}`}
          >
            {campaign.prompt}
          </p>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
            <span className={`text-xs ${subtleText}`}>
              {campaign._count.posts} plattformar ·{" "}
              {new Date(campaign.createdAt).toLocaleDateString("sv-SE", {
                month: "short",
                day: "numeric",
              })}
            </span>

            <div className="flex items-center gap-2">
              <Link
                href={editHref}
                className={`${buttonSecondary} ${buttonSm}`}
              >
                <Pencil className="h-3.5 w-3.5" />
                Redigera
              </Link>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className={`${buttonDangerSoft} ${buttonSm}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Radera
              </button>
            </div>
          </div>
        </div>
      </li>

      <ConfirmModal
        isOpen={modalOpen}
        title="Radera kampanjen?"
        description="Kampanjen och dess inlägg raderas permanent."
        confirmText="Radera"
        pending={deleting}
        onConfirm={handleDelete}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
}
