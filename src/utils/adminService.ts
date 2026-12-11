import type { TenantSlugAction } from "@/validators/adminValidator";
import { parseErrorResponse } from "./error";

export async function updateTenantSlug(
  tenantId: string,
  action: TenantSlugAction,
) {
  const res = await fetch(`/api/admin/tenants/${tenantId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att ändra adressen."),
    );
  }
  return res.json();
}

export async function savePromptKeywords(
  promptKeywords: string[],
): Promise<{ settings: { promptKeywords: string[] } }> {
  const res = await fetch("/api/admin/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ promptKeywords }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att spara nyckelorden."),
    );
  }
  return res.json();
}

export async function saveTenantAiLimit(
  tenantId: string,
  limit: number | null,
): Promise<{ limit: number | null }> {
  const res = await fetch(`/api/admin/tenants/${tenantId}/ai-limit`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ limit }),
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorResponse(res, "Det gick inte att spara AI-gränsen."),
    );
  }
  return res.json();
}
