"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import StatusCard from "@/components/StatusCard";
import { buttonPrimary } from "@/utils/styles";

export default function ErrorPage({ error, reset }) {
  return (
    <StatusCard
      icon={TriangleAlert}
      title="Något gick fel"
      action={
        <button type="button" onClick={reset} className={buttonPrimary}>
          <RotateCcw className="h-4 w-4" />
          Försök igen
        </button>
      }
    >
      {error.message || "Ett oväntat fel inträffade."}
    </StatusCard>
  );
}
