import Link from "next/link";
import { SearchX } from "lucide-react";
import StatusCard from "@/components/ui/StatusCard";
import { buttonPrimary } from "@/utils/styles";

export default function NotFound() {
  return (
    <StatusCard
      icon={SearchX}
      title="Sidan hittades inte"
      action={
        <Link href="/" className={buttonPrimary}>
          Till startsidan
        </Link>
      }
    />
  );
}
