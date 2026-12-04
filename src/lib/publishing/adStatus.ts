import type { PublicationStatus } from "@prisma/client";

/** What Flöda can set on a Meta ad or campaign. */
export type AdToggle = "ACTIVE" | "PAUSED";

export type AdStatusTone = "success" | "warn" | "neutral" | "danger";

export interface AdStatusInfo {
  label: string;
  tone: AdStatusTone;
  /** The ad itself is on and can be paused. */
  canPause: boolean;
  /** The ad itself is paused and can be turned on again. */
  canActivate: boolean;
}

/** Meta ad `status` (what was configured) → Publication.status. */
export function toPublicationStatus(metaStatus: string): PublicationStatus {
  switch (metaStatus) {
    case "ACTIVE":
      return "PUBLISHED";
    case "PAUSED":
      return "PAUSED";
    default: // ARCHIVED, DELETED
      return "UNPUBLISHED";
  }
}

/**
 * Combines the ad's own status with Meta's computed effective_status
 * (e.g. an ACTIVE ad in a paused campaign is CAMPAIGN_PAUSED).
 * Demo ads have no effective_status, so their own status is used.
 */
export function adStatusInfo(p: {
  status: PublicationStatus;
  effectiveStatus: string | null;
}): AdStatusInfo {
  const off = { canPause: false, canActivate: false };
  if (p.status === "UNPUBLISHED") return { label: "Avslutad", tone: "neutral", ...off };
  if (p.status === "FAILED") return { label: "Misslyckad", tone: "danger", ...off };
  if (p.status === "PAUSED") {
    return { label: "Pausad", tone: "warn", canPause: false, canActivate: true };
  }

  const running = { canPause: true, canActivate: false };
  switch (p.effectiveStatus ?? "ACTIVE") {
    case "ACTIVE":
      return { label: "Aktiv", tone: "success", ...running };
    case "PENDING_REVIEW":
    case "IN_PROCESS":
    case "PREAPPROVED":
      return { label: "Granskas", tone: "neutral", ...running };
    case "WITH_ISSUES":
      return { label: "Problem hos Meta", tone: "danger", ...running };
    case "CAMPAIGN_PAUSED":
      return { label: "Kampanj pausad", tone: "warn", ...off };
    case "ADSET_PAUSED":
      return { label: "Annonsgrupp pausad", tone: "warn", ...off };
    case "DISAPPROVED":
      return { label: "Avvisad", tone: "danger", ...off };
    case "PENDING_BILLING_INFO":
      return { label: "Betalning saknas", tone: "danger", ...off };
    case "ARCHIVED":
    case "DELETED":
      return { label: "Avslutad", tone: "neutral", ...off };
    default:
      return { label: "Aktiv", tone: "success", ...off };
  }
}
