import type { NavItem } from "@/components/layout/Header";

export const CAMPAIGNS_PATH = "/campaigns";
export const NEW_CAMPAIGN_PATH = `${CAMPAIGNS_PATH}/new`;
export const ONBOARDING_PATH = "/onboarding";
export const PERFORMANCE_PATH = "/performance";

export const WORKSPACE_NAV_ITEMS: NavItem[] = [
  { href: CAMPAIGNS_PATH, label: "Kampanjer", icon: "megaphone" },
  { href: PERFORMANCE_PATH, label: "Resultat", icon: "barChart" },
  {
    href: "/profile",
    label: "Varumärkesprofil",
    icon: "profile",
    align: "right",
  },
  { href: "/team", label: "Team", icon: "users", align: "right" },
  { href: "/settings", label: "Inställningar", icon: "settings", align: "right" },
];
