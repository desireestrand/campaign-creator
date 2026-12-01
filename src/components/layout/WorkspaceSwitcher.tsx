"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronsUpDown, LayoutGrid, Plus } from "lucide-react";
import BrandAvatar from "@/components/ui/BrandAvatar";
import { workspaceHost, rootUrl, tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import { mutedText } from "@/utils/styles";

export interface WorkspaceOption {
  tenantId: string;
  slug: string;
  name: string;
  avatarUrl?: string | null;
  brandColors?: string[];
}

export default function WorkspaceSwitcher({
  active,
  workspaces,
}: {
  active: WorkspaceOption;
  workspaces: WorkspaceOption[];
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onEvent = (e: PointerEvent | KeyboardEvent) => {
      if (
        e.type === "keydown"
          ? (e as KeyboardEvent).key === "Escape"
          : !rootRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onEvent);
    document.addEventListener("keydown", onEvent);
    return () => {
      document.removeEventListener("pointerdown", onEvent);
      document.removeEventListener("keydown", onEvent);
    };
  }, [open]);

  const list = workspaces.some((w) => w.slug === active.slug)
    ? workspaces
    : [active, ...workspaces];

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className="flex min-w-0 items-center gap-2.5 rounded-lg border border-transparent px-2 py-1.5 text-left transition hover:border-gray-200 hover:bg-gray-50"
      >
        <BrandAvatar
          name={active.name}
          profile={active}
          className="h-8 w-8 text-xs"
          shape="rounded-lg"
        />
        <span className="min-w-0">
          <span className="block max-w-44 truncate text-sm font-semibold leading-tight text-gray-900">
            {active.name}
          </span>
          <span className={`block truncate font-mono text-[11px] ${mutedText}`}>
            {workspaceHost(active.slug)}
          </span>
        </span>
        <ChevronsUpDown
          className="h-3.5 w-3.5 shrink-0 text-gray-400"
          aria-hidden
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute left-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-medium text-gray-500">
            Arbetsytor ({list.length})
          </div>

          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {list.map((w) => {
              const isCurrent = w.slug === active.slug;
              return (
                <a
                  key={w.slug}
                  role="menuitem"
                  href={tenantUrl(w.slug, CAMPAIGNS_PATH)}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition ${
                    isCurrent
                      ? "bg-pink-50 font-semibold text-pink-700"
                      : "text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <BrandAvatar
                    name={w.name}
                    profile={w}
                    className="h-7 w-7 text-[11px]"
                    shape="rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{w.name}</div>
                    <div
                      className={`truncate font-mono text-[11px] font-normal ${
                        isCurrent ? "text-pink-600/80" : mutedText
                      }`}
                    >
                      {workspaceHost(w.slug)}
                    </div>
                  </div>
                  {isCurrent && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-pink-600"
                      aria-hidden
                    />
                  )}
                </a>
              );
            })}
          </div>

          <div className="mt-1.5 space-y-0.5 border-t border-gray-100 pt-1.5 text-xs">
            <a
              role="menuitem"
              href={rootUrl("/workspaces/new")}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-gray-700 transition hover:bg-gray-50 hover:text-gray-900"
            >
              <Plus className="h-3.5 w-3.5 text-pink-600" aria-hidden />
              Ny arbetsyta
            </a>
            <a
              role="menuitem"
              href={rootUrl("/workspaces")}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-gray-700 transition hover:bg-gray-50 hover:text-gray-900"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-gray-400" aria-hidden />
              Alla arbetsytor
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
