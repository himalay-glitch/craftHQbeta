import { BookOpen, ListTodo, MessageCircle, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Pinned to the bottom of the sidebar. */
  foot?: boolean;
}

// Chats first: the PM chat, the one place to ask what's happening. It's the dashboard since 16 Dec (Himalay), so it
// lives at /dashboard, where sign-in lands, and there's no separate Dashboard link. Then the stories. The bots follow in
// the sidebar itself (Sidebar.tsx), hidden for now. No Feature pages (Shubham, 26 Nov: a story's specification and
// engineering pages live on that story's page). Docs sits at the bottom with Connectors, and Settings is in the account
// menu under your avatar, top right (Shubham, 26 Nov).
export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Chats", icon: MessageCircle },
  { href: "/stories", label: "Stories", icon: ListTodo },
  { href: "/docs", label: "Docs", icon: BookOpen, foot: true },
];

/** The page's path without a trailing slash, to compare with the links. */
export const currentPath = (pathname: string) => pathname.replace(/\/$/, "") || "/";

/** Whether a link is the page you're on or the section it's in: a story's page (/stories/hq-43) is under Stories, an
 *  article under Docs (Shubham, 27 Nov: talking with the agent on a story, Stories wasn't marked). */
export const isCurrent = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
