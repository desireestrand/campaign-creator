import type { NavItem } from "@/components/layout/Header";

export const CAMPAIGNS_PATH = "/campaigns";
export const NEW_CAMPAIGN_PATH = `${CAMPAIGNS_PATH}/new`;
export const ONBOARDING_PATH = "/onboarding";

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Arbetsytor", icon: "workspaces" },
  { href: "/admin/users", label: "Användare", icon: "users" },
  { href: "/admin/settings", label: "Inställningar", icon: "settings" },
];

export const WORKSPACE_NAV_ITEMS: NavItem[] = [
  { href: CAMPAIGNS_PATH, label: "Kampanjer", icon: "megaphone" },
  {
    href: "/profile",
    label: "Varumärkesprofil",
    icon: "profile",
    align: "right",
  },
  { href: "/team", label: "Team", icon: "users", align: "right" },
  { href: "/settings", label: "Inställningar", icon: "settings", align: "right" },
];
