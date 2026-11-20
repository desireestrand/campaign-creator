import { parseErrorResponse } from "./error";

export async function registerWorkspace(payload) {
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

export async function requestAdminSetup(payload) {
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

export async function verifyAdminAccount(payload) {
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

export async function generateCampaign(payload) {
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

export async function deleteCampaign(campaignId) {
  const res = await fetch(`/api/campaigns/${campaignId}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att radera kampanjen."),
    );
  }
  return res.json();
}

export async function regenerateCampaignImage(campaignId, prompt) {
  const res = await fetch(`/api/campaigns/${campaignId}/image`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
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

export async function uploadCampaignImage(campaignId, file) {
  const formData = new FormData();
  formData.append("file", file);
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

export async function saveWorkspaceProfile(profile) {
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

export async function uploadWorkspaceAvatar(file) {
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

export async function removeWorkspaceAvatar() {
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

export async function updatePost(postId, updates) {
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

export async function rewritePostText(postId, payload) {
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

export async function createTeamInvite(email) {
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

export async function revokeTeamInvite(inviteId) {
  const res = await fetch(`/api/team/invites/${inviteId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att återkalla inbjudan."),
    );
  }
  return res.json();
}

export async function acceptTeamInvite(payload) {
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

export async function removeTeamMember(userId) {
  const res = await fetch(`/api/team/members/${userId}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att ta bort medlemmen."),
    );
  }
  return res.json();
}

export async function transferWorkspaceOwnership(userId) {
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

export async function removeTenantUser(tenantId, userId) {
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

export async function deleteMyAccount(password) {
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

export async function deleteUserAccount(userId) {
  const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att radera kontot."),
    );
  }
  return res.json();
}

export async function deleteTenant(tenantId) {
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
