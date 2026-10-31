import { SUMMARY_COPY, TIMELINE_COPY, WEIGHT_LOG_COPY } from "@/lib/errors";

export interface AppNavItem {
  href: string;
  label: string;
  /** Shown in the phone bottom bar as well as in the menu and the side nav. */
  tab: boolean;
}

// Labels are the page titles, so the navigation never says something the page itself does not.
export const APP_NAV: readonly AppNavItem[] = [
  { href: "/dashboard", label: "Panel", tab: true },
  { href: "/weight", label: WEIGHT_LOG_COPY.heading, tab: true },
  { href: "/timeline", label: TIMELINE_COPY.heading, tab: true },
  { href: "/summary", label: SUMMARY_COPY.heading, tab: true },
  { href: "/profile", label: "Profil", tab: false },
  { href: "/taper", label: "Plan zakończenia terapii", tab: false },
];

export const SHELL_COPY = { menu: "Menu", navLabel: "Główna nawigacja" } as const;

// A sub-page (for example /summary/share) keeps its parent destination current.
export function isCurrentPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + "/");
}
