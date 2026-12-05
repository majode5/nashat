import { getMessages } from "@/i18n";

/**
 * Primary navigation entries. Only routes that exist are listed — entries are
 * added by the stage that implements the corresponding page (no dead links).
 */
export interface NavigationItem {
  href: string;
  label: string;
}

export const primaryNavigation: readonly NavigationItem[] = [
  { href: "/courses", label: getMessages().layout.browseCourses },
];
