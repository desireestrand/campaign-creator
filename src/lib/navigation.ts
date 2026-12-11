import type { NavItem } from "@/components/layout/Header";
import type { SectionNavItem } from "@/components/layout/SectionSidebar";

export const CAMPAIGNS_PATH = "/campaigns";
export const NEW_CAMPAIGN_PATH = `${CAMPAIGNS_PATH}/new`;
export const ONBOARDING_PATH = "/onboarding";
export const PERFORMANCE_PATH = "/performance";
export const AB_TESTS_PATH = `${PERFORMANCE_PATH}/ab-tests`;
const SETTINGS_PATH = "/settings";

export const PERFORMANCE_NAV: SectionNavItem[] = [
  { href: PERFORMANCE_PATH, label: "Inlägg", icon: "posts" },
  { href: AB_TESTS_PATH, label: "A/B-tester", icon: "trophy" },
];

export const SETTINGS_NAV: SectionNavItem[] = [
  { href: SETTINGS_PATH, label: "Publicering och annonser", icon: "send" },
  { href: `${SETTINGS_PATH}/ai`, label: "AI", icon: "sparkles" },
  { href: `${SETTINGS_PATH}/subdomain`, label: "Subdomän", icon: "globe" },
];

export const WORKSPACE_NAV_ITEMS: NavItem[] = [
  { href: CAMPAIGNS_PATH, label: "Kampanjer", icon: "megaphone" },
  { href: PERFORMANCE_PATH, label: "Resultat", icon: "barChart" },
  { href: "/calendar", label: "Kalender", icon: "calendar" },
  {
    href: "/profile",
    label: "Varumärkesprofil",
    icon: "profile",
    align: "right",
  },
  { href: "/team", label: "Team", icon: "users", align: "right" },
  { href: SETTINGS_PATH, label: "Inställningar", icon: "settings", align: "right" },
];
