import { DoorOpen, LayoutGrid, Plus, UserRound, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** extra path prefixes that also mark this item active */
  activeFor?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Sidebar structure. Add new pages here so the sidebar and navbar title stay in sync. */
export const NAV: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { to: "/", label: "Boards", icon: LayoutGrid, activeFor: ["/boards/"] },
      { to: "/boards/new", label: "New board", icon: Plus },
      { to: "/join", label: "Join with ID", icon: DoorOpen },
    ],
  },
  { label: "Account", items: [{ to: "/profile", label: "Profile", icon: UserRound }] },
];

const TITLES: [RegExp, string][] = [
  [/^\/$/, "Boards"],
  [/^\/boards\/new$/, "New board"],
  [/^\/boards\/\d+\/settings$/, "Board settings"],
  [/^\/profile/, "Profile"],
];

export function titleFor(pathname: string): string {
  return TITLES.find(([re]) => re.test(pathname))?.[1] ?? "Not found";
}

export function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.to === "/") return pathname === "/" || (item.activeFor ?? []).some((p) => pathname.startsWith(p) && pathname !== "/boards/new");
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}
