"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmModal from "@/components/ui/ConfirmModal";

/** A click on a link that would leave this page, as a URL; otherwise null. */
function leavingUrl(e: MouseEvent): URL | null {
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  ) {
    return null;
  }
  const link = (e.target as Element | null)?.closest?.("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return null;
  // New tabs and downloads don't leave the page.
  if (link.target === "_blank" || link.hasAttribute("download")) return null;
  const url = new URL(link.href, window.location.href);
  const here = window.location;
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return url;
}

/**
 * While `when` is true, asks before leaving the page: on reload/close (the
 * browser's own prompt) and on any link click, including the menu and
 * workspace switcher, which navigate in-app and skip `beforeunload`.
 */
export default function UnsavedChangesGuard({ when }: { when: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState<URL | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault();
    };
    // Capture phase, so this runs before Next's <Link> handler.
    const onClick = (e: MouseEvent) => {
      const url = leavingUrl(e);
      if (!url) return;
      e.preventDefault();
      e.stopPropagation();
      setPending(url);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [when]);

  function leave() {
    if (!pending) return;
    leaving.current = true;
    if (pending.origin === window.location.origin) {
      router.push(`${pending.pathname}${pending.search}${pending.hash}`);
    } else {
      window.location.assign(pending.href);
    }
    setPending(null);
  }

  return (
    <ConfirmModal
      isOpen={!!pending}
      title="Lämna utan att spara?"
      description="Du har osparade ändringar som försvinner om du lämnar sidan."
      confirmText="Lämna sidan"
      cancelText="Stanna kvar"
      onConfirm={leave}
      onClose={() => setPending(null)}
    />
  );
}
