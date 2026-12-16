import { useRef, useState } from "react";
import { History, Search, Trash2 } from "lucide-react";
import { Popover } from "radix-ui";
import { MENU_CONTENT } from "@/components/dashboard/classes";
import type { ChatMessage, SavedChat } from "@/types/ask";

/** "just now", "12m ago", "3h ago", "Yesterday", "3 days ago": when a chat was last touched. */
export function ago(ms: number) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return h < 48 ? "Yesterday" : `${Math.floor(h / 24)} days ago`;
}

/** The last thing the PM said in a chat, for the line under its title. */
export function lastLine(messages: ChatMessage[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.from === "me") continue;
    const text = m.blocks.find((b) => b.kind === "text");
    if (text && text.kind === "text") return text.text;
  }
  return "";
}

export type ListedChat = SavedChat & { agoMinutes?: number };

/** When a chat was last touched: stored chats carry a time, the examples an age. */
export const touched = (c: ListedChat, now: number) => c.updatedAt || now - (c.agoMinutes ?? 0) * 60000;

/**
 * Every past chat, from the clock icon at the top of the chat, next to New chat (Himalay, 16 Dec: no panel beside the
 * chat, no Today / Yesterday groups). A search field, then one flat list, newest first: click a chat to open it, or the
 * bin to delete it. A popover, not a menu, so typing goes to the search instead of the menu's type-to-select.
 */
export function ChatsMenu({
  chats,
  currentId,
  onOpen,
  onDelete,
}: {
  chats: ListedChat[];
  currentId: string | null;
  onOpen: (chat: ListedChat) => void;
  onDelete: (chat: ListedChat) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // The time it was opened, for the "3h ago" labels (read on open, not while drawing).
  const [now, setNow] = useState(0);
  const search = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();
  const shown = chats
    .filter((c) => !q || `${c.title} ${lastLine(c.messages)}`.toLowerCase().includes(q))
    .map((c) => ({ c, t: touched(c, now) }))
    .sort((x, y) => y.t - x.t);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setNow(Date.now());
          setQuery("");
        }
      }}
    >
      <Popover.Trigger
        aria-label="Your chats"
        title="Your chats"
        className="inline-flex size-8 flex-none items-center justify-center rounded-lg text-[var(--tx2)] pointer-coarse:size-11 transition-colors duration-[120ms] hover:bg-field hover:text-[var(--tx)] data-[state=open]:bg-field data-[state=open]:text-[var(--tx)]"
      >
        <History aria-hidden="true" size={16} strokeWidth={1.75} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          aria-label="Your chats"
          className={`${MENU_CONTENT} flex max-h-[min(460px,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-16px)] flex-col py-0`}
        >
          <label className="m-2 flex h-9 flex-none items-center gap-2 rounded-lg bg-field px-3 focus-within:bg-[var(--field-bg-focus)] focus-within:ring-1 focus-within:ring-[var(--ctl)]">
            <Search aria-hidden="true" size={14} strokeWidth={1.75} className="flex-none text-[var(--tx2)]" />
            <span className="sr-only">Search chats</span>
            <input
              ref={search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats…"
              className="min-w-0 flex-1 bg-transparent text-[13px] leading-[18px] text-[var(--tx)] outline-none placeholder:text-[var(--tx2)]"
            />
          </label>
          <ul className="min-h-0 flex-1 list-none overflow-y-auto px-1 pb-1">
            {shown.map(({ c, t }) => {
              const current = c.id === currentId;
              return (
                <li key={c.id} className="group/chat relative">
                  <button
                    type="button"
                    onClick={() => {
                      onOpen(c);
                      setOpen(false);
                    }}
                    aria-current={current ? "true" : undefined}
                    className={`flex h-10 w-full items-center gap-2 rounded-[6px] pr-10 pl-3 text-left text-[14px] leading-5 text-[var(--tx)] outline-none hover:bg-[var(--menu-h)] focus-visible:bg-[var(--menu-h)] ${current ? "bg-[var(--menu-h)] font-medium" : ""}`}
                  >
                    <span className="min-w-0 flex-1 truncate">{c.title}</span>
                    <span className="flex-none text-[12px] leading-4 font-normal text-[var(--tx2)] tabular-nums">{ago(now - t)}</span>
                  </button>
                  {/* Shown on hover or focus with a mouse; always there on touch, which has no hover. */}
                  <button
                    type="button"
                    // Its row goes with it, so keep the keyboard in the popover: back to the search.
                    onClick={() => {
                      onDelete(c);
                      search.current?.focus();
                    }}
                    aria-label={`Delete “${c.title}”`}
                    title="Delete chat"
                    className="absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--menu-h)] text-[var(--tx2)] opacity-0 transition-[opacity,color] duration-[120ms] group-hover/chat:opacity-100 hover:text-[var(--red)] focus-visible:opacity-100 pointer-coarse:opacity-100"
                  >
                    <Trash2 aria-hidden="true" size={14} strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && (
              <li className="px-3 py-6 text-center text-[13px] leading-[18px] text-[var(--tx2)]">
                {q ? `No chat matches “${query.trim()}”.` : "Your chats will show up here."}
              </li>
            )}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
