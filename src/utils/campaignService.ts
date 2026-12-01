import type { z } from "zod";
import type { PostField } from "@/lib/campaignOptions";
import type {
  adminSetupSchema,
  registerSchema,
  verifyAdminSchema,
} from "@/validators/authValidator";
import type {
  campaignCreateSchema,
  postRewriteSchema,
  postSaveSchema,
  variantSchema,
} from "@/validators/campaignValidator";
import type {
  WorkspaceProfile,
  WorkspaceProfileInput,
} from "@/validators/profileValidator";
import type { acceptInviteSchema } from "@/validators/teamValidator";
import { parseErrorResponse } from "./error";

type Success = { success: true };

export async function registerWorkspace(
  payload: z.input<typeof registerSchema>,
): Promise<{ slug: string }> {
  const res = await fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte skapa din arbetsyta. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function requestAdminSetup(
  payload: z.input<typeof adminSetupSchema>,
): Promise<{ verificationRequired: boolean; mockVerificationUrl?: string }> {
  const res = await fetch("/api/auth/admin-setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte skicka verifieringsmejlet. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function verifyAdminAccount(
  payload: z.input<typeof verifyAdminSchema>,
): Promise<{ verified: boolean; url: string }> {
  const res = await fetch("/api/auth/verify-admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Vi kunde inte verifiera e-postadressen."),
    );
  }
  return res.json();
}

export async function generateCampaign(
  payload: z.input<typeof campaignCreateSchema>,
): Promise<{ campaign: { id: string } }> {
  const res = await fetch("/api/campaigns", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte generera kampanjen. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function deleteCampaign(campaignId: string): Promise<Success> {
  const res = await fetch(`/api/campaigns/${campaignId}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att radera kampanjen."),
    );
  }
  return res.json();
}

type ImageSlot = z.infer<typeof variantSchema>;

export async function regenerateCampaignImage(
  campaignId: string,
  prompt: string,
  slot: ImageSlot,
): Promise<{ imageUrl: string }> {
  const res = await fetch(`/api/campaigns/${campaignId}/image`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, slot }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte generera en ny bild. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function uploadCampaignImage(
  campaignId: string,
  file: File,
  slot: ImageSlot,
): Promise<{ imageUrl: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("slot", slot);
  const res = await fetch(`/api/campaigns/${campaignId}/image`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte ladda upp bilden. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function saveWorkspaceProfile(
  profile: WorkspaceProfileInput,
): Promise<{ profile: WorkspaceProfile }> {
  const res = await fetch("/api/workspace/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Vi kunde inte spara varumärkesprofilen."),
    );
  }
  return res.json();
}

export async function uploadWorkspaceAvatar(
  file: File,
): Promise<{ avatarUrl: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/workspace/profile/avatar", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Vi kunde inte ladda upp logotypen."),
    );
  }
  return res.json();
}

export async function importWorkspaceAvatar(
  url: string,
): Promise<{ avatarUrl: string }> {
  const res = await fetch("/api/workspace/profile/avatar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Vi kunde inte spara logotypen."),
    );
  }
  return res.json();
}

export async function removeWorkspaceAvatar(): Promise<Success> {
  const res = await fetch("/api/workspace/profile/avatar", {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Vi kunde inte ta bort logotypen."),
    );
  }
  return res.json();
}

export async function savePost(
  postId: string,
  updates: z.input<typeof postSaveSchema>,
): Promise<{ post: unknown }> {
  const res = await fetch(`/api/posts/${postId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Kunde inte spara inlägget."),
    );
  }
  return res.json();
}

export async function rewritePostText(
  postId: string,
  payload: z.input<typeof postRewriteSchema>,
): Promise<{ fields: Partial<Record<PostField, string>> }> {
  const res = await fetch(`/api/posts/${postId}/regenerate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte skriva om inlägget. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function createTeamInvite(
  email: string,
): Promise<
  { token: string; added?: undefined } | { added: true; token?: undefined }
> {
  const res = await fetch("/api/team/invites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte skapa inbjudan. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function revokeTeamInvite(userId: string): Promise<Success> {
  const res = await fetch(`/api/team/invites/${userId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att återkalla inbjudan."),
    );
  }
  return res.json();
}

export async function acceptTeamInvite(
  payload: z.input<typeof acceptInviteSchema>,
): Promise<{ url: string }> {
  const res = await fetch("/api/team/invites/accept", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(
        res,
        "Vi kunde inte acceptera inbjudan. Försök igen.",
      ),
    );
  }
  return res.json();
}

export async function removeTeamMember(userId: string): Promise<Success> {
  const res = await fetch(`/api/team/members/${userId}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att ta bort medlemmen."),
    );
  }
  return res.json();
}

export async function transferWorkspaceOwnership(
  userId: string,
): Promise<Success> {
  const res = await fetch(`/api/team/members/${userId}/owner`, {
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att överlåta ägarskapet."),
    );
  }
  return res.json();
}

export async function removeTenantUser(
  tenantId: string,
  userId: string,
): Promise<Success> {
  const res = await fetch(`/api/admin/tenants/${tenantId}/users/${userId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att ta bort användaren."),
    );
  }
  return res.json();
}

export async function deleteMyAccount(password: string): Promise<Success> {
  const res = await fetch("/api/account", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att radera kontot."),
    );
  }
  return res.json();
}

export async function deleteUserAccount(userId: string): Promise<Success> {
  const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att radera kontot."),
    );
  }
  return res.json();
}

export async function deleteTenant(tenantId: string): Promise<Success> {
  const res = await fetch(`/api/admin/tenants/${tenantId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att radera arbetsytan."),
    );
  }
  return res.json();
}

export interface ExtractedLogoCandidate {
  url: string;
  kind:
    | "og-image"
    | "svg-inline"
    | "apple-touch-icon"
    | "icon"
    | "img"
    | "css-background";
  tone: "light" | "dark" | "unknown";
}

export interface ExtractedBrandProfile {
  website: string;
  senderEmail: string;
  handles: {
    instagram?: string;
    facebook?: string;
    threads?: string;
    linkedin?: string;
    tiktok?: string;
    youtube?: string;
  };
  brandColors: string[];
  logos: ExtractedLogoCandidate[];
  brandDescription: string;
  targetAudience: string;
  toneOfVoice: string;
  forbiddenWords: string[];
  preferredCtaStyle: string;
}

export interface WorkspaceSlugState {
  slug: string;
  requestedSlug: string | null;
  slugStatus: "PENDING" | "APPROVED" | "DECLINED";
}

/** Asks for a new subdomain; an admin approves it. */
export async function requestWorkspaceSlug(
  slug: string,
): Promise<WorkspaceSlugState> {
  const res = await fetch("/api/workspace/slug", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att skicka förfrågan."),
    );
  }
  return res.json();
}
