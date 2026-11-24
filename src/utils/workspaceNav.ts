import { ROOT_DOMAIN } from "@/lib/domain";
import { parseErrorResponse } from "./error";

export async function goToWorkspace({ slug, target = window }) {
  try {
    const res = await fetch("/api/session/handoff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    });

    if (!res.ok) {
      const errorMsg = await parseErrorResponse(
        res,
        "Kunde inte öppna arbetsytan. Logga in igen.",
      );
      if (target !== window) target?.close();
      return errorMsg;
    }

    const data = await res.json();
    const query = new URLSearchParams({ token: data.token });
    const url = `${window.location.protocol}//${data.slug}.${ROOT_DOMAIN}/welcome?${query}`;

    if (target) target.location.href = url;
    else window.location.href = url;
  } catch {
    if (target !== window) target?.close();
    return "Kunde inte nå servern. Kontrollera din anslutning och försök igen.";
  }
}
