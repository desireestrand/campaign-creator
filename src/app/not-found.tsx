import Link from "next/link";
import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import StatusCard from "@/components/ui/StatusCard";
import { buttonLg, buttonPrimary } from "@/utils/styles";

export const metadata: Metadata = { title: "Sidan hittades inte" };

export default function NotFound() {
  return (
    <StatusCard
      icon={SearchX}
      title="Sidan hittades inte"
      action={
        <Link href="/" className={`${buttonPrimary} ${buttonLg}`}>
          Till startsidan
        </Link>
      }
    />
  );
}
