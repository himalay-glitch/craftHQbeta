import { useState, type MouseEvent } from "react";
import { Popover } from "radix-ui";
import { Bell } from "lucide-react";
import { BotAvatar } from "@/components/ask/BotAvatar";
import { TEAM } from "@/components/ask/team";
import { CONTROL_RESET, ICON_BTN, TAP_AREA } from "@/components/stories/controls";
import { storyRef } from "@/components/dashboard/format";
import { PersonAvatar } from "@/components/dashboard/PersonAvatar";
import { Tip } from "@/components/stories/Tip";
import { markAllRead, markRead, useNotices, useRead, type Notice } from "./data";

const fromName = (n: Notice) => (n.from.kind === "bot" ? TEAM[n.from.id].name : n.from.name);

/**
 * One notification (DESIGN.md §6.5): the face of who it's from, the summary with the story's title in medium, the
 * story and the time, and, when it waits on you, its one action. Unread: a 6 px dot and the title in medium.
 * The whole row opens the story; the action opens it too, named for what you'll do there. Exported so hq-26's demo can
 * show what a teammate gets, in the same row.
 */
export function NoticeRow({ n, unread, onOpen }: { n: Notice; unread: boolean; onOpen: (e: MouseEvent<HTMLAnchorElement>) => void }) {
  const href = `/stories/${storyRef(n.storyId)}`;
  const [before, title, after] = n.text;
  return (
    <li className="relative flex items-start gap-3 rounded-2xl px-3 py-2.5 max-sm:flex-wrap max-sm:gap-y-1.5 transition-colors duration-(--duration-instant) hover:bg-hover">
      <span aria-hidden="true" className={`mt-3 size-1.5 flex-none rounded-full ${unread ? "bg-foreground" : ""}`} />
      <span className="mt-0.5 flex flex-none">
        {n.from.kind === "bot" ? <BotAvatar id={n.from.id} size={28} /> : <PersonAvatar initials={n.from.initials} size={28} />}
      </span>
      <span className="min-w-0 flex-1">
        <a
          href={href}
          onClick={onOpen}
          className="block text-body text-pretty text-foreground outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-focus"
        >
          {before}
          <span className={unread ? "font-medium" : undefined}>{title}</span>
          {after}
          {unread && <span className="sr-only"> (unread)</span>}
        </a>
        <span className="mt-0.5 block text-caption leading-4 text-muted-foreground">
          <span className="tabular-nums">{storyRef(n.storyId)}</span> · {fromName(n)} · {n.when}
        </span>
      </span>
      {/* Phones: the action goes under the words, lined up with them, so the words keep the card's width instead of
          wrapping into a narrow column beside it. */}
      {n.action && (
        <span className="flex flex-none max-sm:basis-full max-sm:pl-14.5">
          <a
            href={href}
            onClick={onOpen}
            aria-label={`${n.action}: ${title}`}
            className={`relative z-(--z-sticky) mt-0.5 inline-flex h-7 flex-none items-center rounded-full bg-card px-3 text-caption leading-4 font-medium text-foreground ring-1 ring-border transition-colors duration-(--duration-instant) hover:bg-hover ${TAP_AREA}`}
          >
            {n.action}
          </a>
        </span>
      )}
    </li>
  );
}

/**
 * Notifications, in the top bar on every signed-in page (Shubham, 26 Nov: they matter more than chat there). The bell
 * counts what you haven't read; it opens a card under it: what needs you first (blocked until you act, each with
 * its action), then updates on your stories. Opening one marks it read. It's a card, not a side panel, so it's
 * a quick look: Esc or a click outside closes it, and the page underneath stays as it was.
 */
export function Notifications() {
  const [open, setOpen] = useState(false);
  const read = useRead();
  const notices = useNotices();
  const unread = notices.filter((n) => !read.has(n.id)).length;
  const needsYou = notices.filter((n) => n.action);
  const updates = notices.filter((n) => !n.action);
  const section = (label: string, items: Notice[]) =>
    items.length > 0 && (
      <section aria-label={label} className="pt-1">
        <h3 className="m-0 px-3 pt-2 pb-1 text-caption leading-4 font-medium text-muted-foreground">
          {label} <span className="font-normal tabular-nums">· {items.length}</span>
        </h3>
        <ul className="m-0 list-none p-0">
          {items.map((n) => (
            <NoticeRow key={n.id} n={n} unread={!read.has(n.id)} onOpen={() => markRead(n.id)} />
          ))}
        </ul>
      </section>
    );

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tip label="Notifications" side="bottom">
        <Popover.Trigger
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className={`${ICON_BTN} relative ${open ? "bg-field text-foreground" : ""}`}
        >
          <Bell aria-hidden="true" size={18} strokeWidth={1.5} />
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-inverse px-1 text-caption leading-none font-semibold text-white tabular-nums ring-2 ring-card"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Popover.Trigger>
      </Tip>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label="Notifications"
          className={`${CONTROL_RESET} z-(--z-popover) flex max-h-[min(600px,calc(100dvh-var(--bar-h)-24px))] w-[min(420px,calc(100vw-16px))] flex-col overflow-hidden rounded-card bg-card shadow-floating outline-none`}
        >
          <div className="flex h-12 flex-none items-center gap-2 pr-3 pl-5">
            <h2 className="m-0 flex-1 text-body leading-5 font-semibold text-foreground">Notifications</h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="h-7 rounded-full px-2.5 text-caption leading-4 font-medium text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-hover hover:text-foreground"
              >
                Mark all as read
              </button>
            )}
          </div>
          {/* `relative` keeps the rows' screen-reader text inside the scroll area. */}
          <div className="relative min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {notices.length ? (
              <>
                {section("Needs you", needsYou)}
                {section("Updates", updates)}
              </>
            ) : (
              <p className="m-0 px-3 py-10 text-center text-caption text-muted-foreground">You’re all caught up.</p>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
