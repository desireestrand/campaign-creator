"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageIcon, PenLine, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import { deleteCampaign } from "@/utils/campaignService";
import { formatDate } from "@/utils/format";
import type { Awareness } from "@prisma/client";
import {
  buttonDangerSoft,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardFooter,
  mutedText,
  textMeta,
  textPrimary,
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
  const [error, setError] = useState("");

  const editHref = `/editor/${campaign.id}`;

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      await deleteCampaign(campaign.id);
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunde inte radera kampanjen",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <li
        className={`${cardClass} group flex flex-col overflow-hidden text-xs transition-colors hover:border-pink-600`}
      >
        <Link
          href={editHref}
          className="flex flex-1 items-start gap-4 p-6 transition-colors group-hover:bg-pink-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pink-600"
        >
          {campaign.imageUrl ? (
            <span className="relative block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
              <Image
                src={campaign.imageUrl}
                alt=""
                fill
                sizes="64px"
                unoptimized={!campaign.imageUrl.startsWith("/")}
                className="object-cover"
              />
            </span>
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-400">
              <ImageIcon className="h-5 w-5" aria-hidden />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className={`truncate text-sm ${textPrimary}`}>
              {campaign.title}
            </h3>
            <p className={`line-clamp-2 leading-relaxed ${mutedText}`}>
              {campaign.prompt}
            </p>
          </div>
        </Link>

        <div className={cardFooter}>
          <span className={textMeta}>
            {campaign._count.posts} kanaler · {formatDate(campaign.createdAt)}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className={`${buttonDangerSoft} ${buttonSm}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Radera
            </button>
            <Link href={editHref} className={`${buttonSecondary} ${buttonSm}`}>
              <PenLine className="h-3.5 w-3.5" aria-hidden />
              Redigera
            </Link>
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
        onClose={() => {
          setModalOpen(false);
          setError("");
        }}
      >
        <ErrorMessage message={error} />
      </ConfirmModal>
    </>
  );
}
