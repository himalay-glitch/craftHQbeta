import { BookOpen, ListTodo, MessageCircle, PanelsTopLeft, Settings, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Pinned to the bottom of the sidebar. */
  foot?: boolean;
}

// Chats first: the PM chat, the one place to ask what's happening. It's the dashboard since 16 Dec (Himalay), so it
// lives at /dashboard, where sign-in lands, and there's no separate Dashboard link. Then the prototype's links;
// Feature pages and Docs lead nowhere yet. The bots follow in the sidebar itself (Sidebar.tsx), hidden for now.
export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Chats", icon: MessageCircle },
  { href: "/stories", label: "Stories", icon: ListTodo },
  { href: "/pages", label: "Feature pages", icon: PanelsTopLeft },
  { href: "/docs", label: "Docs", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings, foot: true },
];

/** The page's path without a trailing slash, to compare with the links. */
export const currentPath = (pathname: string) => pathname.replace(/\/$/, "") || "/";
