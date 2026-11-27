"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import StatusCard from "@/components/ui/StatusCard";
import { buttonLg, buttonPrimary } from "@/utils/styles";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <StatusCard
      icon={TriangleAlert}
      title="Något gick fel"
      action={
        <button
          type="button"
          onClick={reset}
          className={`${buttonPrimary} ${buttonLg}`}
        >
          <RotateCcw className="h-4 w-4" />
          Försök igen
        </button>
      }
    >
      {error.message || "Ett oväntat fel inträffade."}
    </StatusCard>
  );
}
