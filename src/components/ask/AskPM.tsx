import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDown, CircleAlert, CircleX, GitMerge, GitPullRequest, Hammer, ListChecks, PenTool, SquarePen, type LucideIcon } from "lucide-react";
import type { AskData, BotId, ChatMessage, Turn } from "@/types/ask";
import { ChatsMenu, type ListedChat } from "./ChatsMenu";
import type { BlockActions } from "./Blocks";
import { answer, pickDesign, understands } from "./brain";
import { BotAvatar } from "./BotAvatar";
import { Composer } from "./Composer";
import { deleteChat, newChatId, newMessageId, saveChat, seedChats, titleOf, useSavedChats } from "./history";
import { BotMessage, plainText, Thinking, UserMessage, WORD_MS, words } from "./Message";
import { TEAM } from "./team";
import styles from "./ask.module.css";

const REDUCED = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

// The welcome's three cards. Kept calm: no lists or labels here; the work itself happens behind the PM. Each had the
// face of the agent the PM gives it to; the agents are hidden for now (Himalay, 16 Dec), so each has an icon instead,
// and the PM is the only face on the page.
const STARTERS: { icon: LucideIcon; title: string; text: string; ask: string }[] = [
  { icon: ListChecks, title: "What’s happening?", text: "A quick read on every story, and what needs you", ask: "What’s happening right now?" },
  { icon: PenTool, title: "Design a screen", text: "Three directions to pick from, in minutes", ask: "Design a settings page" },
  { icon: Hammer, title: "Build something", text: "Turn an idea into a story and get it started", ask: "Build check-in reminders" },
];

// Under the cards, where three questions were: where things stand, as small counts (Himalay, 16 Dec). Each is still a
// question: clicking one asks the PM about it. The icon takes its status tone's mark (DESIGN.md §3.1, §7.12); "need
// you" is the person's own queue, not a status. A count of 0 isn't shown.
const COUNTS: { icon: LucideIcon; mark: string; label: string; ask: string; count: (d: AskData) => number }[] = [
  { icon: CircleAlert, mark: "text-warning", label: "need you", ask: "What’s happening right now?", count: (d) => d.needsYou.length },
  { icon: GitPullRequest, mark: "text-warning", label: "to review", ask: "What needs my review?", count: (d) => d.review.length },
  { icon: CircleX, mark: "text-danger-ink", label: "stuck", ask: "What’s stuck, and why?", count: (d) => d.stuck.length },
  { icon: GitMerge, mark: "text-success", label: "merged this week", ask: "What merged this week?", count: (d) => d.merged.length },
];

/** The empty state: the PM over a soft glow, a greeting, three things to start with. */
function Welcome({ data, onAsk }: { data: AskData; onAsk: (q: string) => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-4 text-center max-sm:[@media(max-height:760px)]:py-2 sm:py-10 sm:[@media(max-height:860px)]:py-4 sm:[@media(max-height:760px)]:py-1!">
      {/* The glow floats with the PM, inside one layer, so the poster's white melts into it (multiply). Phones show it at
          three quarters, taking back the space below it; the room above keeps its glow from being cut off by the scroll edge.
          Short screens (an iPad on its side, a laptop) show it at four fifths, so the whole welcome fits without scrolling;
          short phones show it smaller still, drop the line under the greeting and keep only the starters' titles. */}
      <div className={`relative ${styles.bob} max-sm:-mb-6 max-sm:scale-75 max-sm:[@media(max-height:760px)]:-my-6 max-sm:[@media(max-height:760px)]:scale-60! sm:[@media(max-height:860px)]:-my-3 sm:[@media(max-height:860px)]:scale-80`}>
        <span
          aria-hidden="true"
          className="absolute inset-[-55%] rounded-full max-sm:inset-[-30%] [html[data-theme=dark]_&]:[background:radial-gradient(closest-side,color-mix(in_srgb,var(--agent-pm)_26%,transparent)_0%,color-mix(in_srgb,var(--agent-pm)_8%,transparent)_55%,transparent_100%)]!"
          style={{ background: `radial-gradient(closest-side, ${TEAM.pm.tint} 0%, rgb(253 226 212 / 0.6) 55%, transparent 100%)` }}
        />
        <BotAvatar id="pm" size={124} bare animate className="overflow-visible!" />
      </div>
      <h1 className="mt-5 max-sm:[@media(max-height:760px)]:mt-1 sm:[@media(max-height:860px)]:mt-3 text-[28px] leading-9 font-semibold tracking-[-0.025em] text-[var(--tx)] sm:text-[34px] sm:leading-10">Hi {data.firstName}, what’s up?</h1>
      <p className="mt-2 text-[15px] leading-6 text-[var(--tx2)] max-sm:[@media(max-height:760px)]:hidden">How can I help with {data.project} today?</p>

      {/* Phones: one compact row each (icon, then the words beside it), so all three and the counts fit above the composer. */}
      <div className="mt-6 max-sm:[@media(max-height:760px)]:mt-4 grid w-full max-w-[640px] grid-cols-1 gap-2 sm:mt-9 sm:grid-cols-3 sm:[@media(max-height:860px)]:mt-6 sm:gap-3">
        {STARTERS.map((s) => (
          <button
            key={s.title}
            type="button"
            onClick={() => onAsk(s.ask)}
            className="flex items-center gap-3 rounded-[16px] bg-card p-3 text-left sm:flex-col sm:items-start sm:gap-0 sm:rounded-[18px] sm:p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_6px_20px_rgb(0_0_0/0.05)] ring-1 ring-[var(--ring)] transition-[transform,box-shadow,background-color] duration-[160ms] hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgb(0_0_0/0.04),0_12px_28px_rgb(0_0_0/0.08)] motion-reduce:hover:translate-y-0 [html[data-theme=dark]_&]:hover:bg-[var(--ctl-bg-h)] [html[data-theme=dark]_&]:hover:ring-[var(--ring-drag)]"
          >
            <span aria-hidden="true" className="flex size-10 flex-none items-center justify-center rounded-[12px] bg-[var(--fill-3)] text-[var(--tx)]">
              <s.icon size={20} strokeWidth={1.75} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[14px] leading-5 font-semibold text-[var(--tx)] sm:mt-6 sm:[@media(max-height:860px)]:mt-3">{s.title}</span>
              <span className="mt-0.5 text-[13px] leading-[18px] text-pretty text-[var(--tx2)] max-sm:[@media(max-height:760px)]:hidden sm:mt-1">{s.text}</span>
            </span>
          </button>
        ))}
      </div>
      {/* Phones: one row that scrolls sideways, edge to edge, so no chip wraps out of sight under the composer. The shortest
          phones (an iPhone SE, or any phone once Safari's bars take their share) leave them out: "What's happening?" covers them. */}
      <ul
        aria-label="Where things stand"
        className="mt-3 flex list-none flex-wrap justify-center sm:mt-4 gap-1.5 pointer-coarse:gap-2 max-sm:-mx-6 max-sm:w-[calc(100%+48px)] max-sm:flex-nowrap max-sm:justify-start max-sm:overflow-x-auto max-sm:px-6 max-sm:py-1 max-sm:[scrollbar-width:none] max-sm:[@media(max-height:700px)]:hidden"
      >
        {COUNTS.filter((c) => c.count(data) > 0).map((c) => (
          <li key={c.label} className="flex-none">
            <button
              type="button"
              onClick={() => onAsk(c.ask)}
              title={c.ask}
              // On touch, 36 px tall with a hit area 4 px beyond it on each side: 44 px to tap, rows still apart.
              className="relative inline-flex h-7 items-center gap-1.5 rounded-full bg-card pr-2.5 pl-2 pointer-coarse:h-9 pointer-coarse:after:absolute pointer-coarse:after:-inset-1 pointer-coarse:after:content-[''] text-[12px] leading-4 text-[var(--tx2)] ring-1 ring-[var(--ring)] transition-[color,box-shadow,background-color] duration-[120ms] hover:text-[var(--tx)] hover:ring-[var(--ring-drag)] [html[data-theme=dark]_&]:hover:bg-[var(--ctl-bg-on)]"
            >
              <c.icon aria-hidden="true" size={13} strokeWidth={2} className={c.mark} />
              <span className="font-semibold text-[var(--tx)] tabular-nums">{c.count(data)}</span>
              {c.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Files = { name: string; size: number }[];

/** The PM acknowledging files sent with a message, before the answer itself. */
function filesNote(files: Files): Turn {
  const one = files.length === 1;
  const names = files.map((f) => f.name).join(", ");
  return {
    from: "pm",
    delay: 500,
    blocks: [{ kind: "text", text: `Got ${one ? names : `${files.length} files (${names})`}. I’ll keep ${one ? "it" : "them"} with this chat and attach ${one ? "it" : "them"} to the story.` }],
  };
}

/**
 * Chats (demo), the signed-in home at /dashboard: the one place to ask what's happening and hand out work. You only
 * talk to the PM: it answers, gives each job to the right agent and brings back what that agent made. New chat and
 * every past chat sit at the top.
 */
export function AskPM({ data }: { data: AskData }) {
  const reduced = useReducedMotion();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // The open chat's id (made when its first message is sent), and the messages that arrived live, which stream in.
  const [chatId, setChatId] = useState<string | null>(null);
  const [liveIds, setLiveIds] = useState<Set<string>>(new Set());
  const [thinking, setThinking] = useState<{ from: BotId; wait?: BotId } | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [handedOff, setHandedOff] = useState<Set<BotId>>(new Set());
  const [atBottom, setAtBottom] = useState(true);
  const timers = useRef<number[]>([]);
  const field = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const loaded = useRef<ChatMessage[] | null>(null);

  // Auto-scroll: while you're at the bottom (`stick`), any growth of the thread (a new message, streaming words, a
  // card, an image loading) snaps the newest line into view, instantly, so there's no animation to fight. Only you
  // scrolling up stops it; coming back to the bottom, sending, or Latest starts it again. The welcome never scrolls.
  const stick = useRef(true);
  const toBottom = useCallback((smooth = false) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);
  // Only a scroll UP is you leaving the bottom. Our own jumps only ever go down, and the thread can grow again before
  // a jump's scroll event arrives, so "not at the bottom" alone would wrongly switch following off.
  const lastTop = useRef(0);
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const up = el.scrollTop < lastTop.current - 2;
    lastTop.current = el.scrollTop;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 48) stick.current = true;
    else if (up) stick.current = false;
    setAtBottom(stick.current);
  };
  const hasThread = messages.length > 0;
  useEffect(() => {
    const el = thread.current;
    if (!hasThread || !el) return;
    const follow = new ResizeObserver(() => {
      if (stick.current) toBottom();
    });
    follow.observe(el);
    return () => follow.disconnect();
  }, [hasThread, toBottom]);
  const toLatest = () => {
    stick.current = true;
    toBottom(!reduced);
  };

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const play = useCallback(
    (turns: Turn[]) => {
      setBusy(true);
      let at = 0;
      turns.forEach((turn, i) => {
        timers.current.push(window.setTimeout(() => setThinking({ from: turn.from, wait: turn.wait }), at));
        at += turn.delay;
        timers.current.push(
          window.setTimeout(() => {
            const t = Date.now();
            const id = newMessageId();
            setThinking(null);
            setMessages((m) => [...m, { id, from: turn.from, blocks: turn.blocks, at: t }]);
            setLiveIds((l) => new Set(l).add(id));
            // The work a bot was doing has come back: its handoff ticks.
            if (turn.wait) setHandedOff((h) => new Set(h).add(turn.wait as BotId));
            setAnnounce(`${TEAM[turn.from].name}: ${plainText(turn.blocks)}`);
            if (i === turns.length - 1) setBusy(false);
          }, at),
        );
        // Let this reply finish streaming before the next bot starts thinking.
        at += reduced ? 300 : Math.min(2400, turn.blocks.reduce((n, b) => n + words(b), 0) * WORD_MS + 500);
      });
    },
    [reduced],
  );

  const send = useCallback(
    (raw: string, files: Files = []) => {
      const text = raw.trim();
      if ((!text && files.length === 0) || busy) return;
      stick.current = true;
      if (!chatId) setChatId(newChatId());
      setMessages((m) => [
        ...m,
        { id: newMessageId(), from: "me", blocks: [{ kind: "text", text }], at: Date.now(), ...(files.length ? { files } : {}) },
      ]);
      setInput("");
      // With files, a note the script doesn't follow just gets the PM's acknowledgement, not its generic reply.
      const turns = text && (!files.length || understands(text)) ? answer(text, data) : [];
      play(files.length ? [filesNote(files), ...turns] : turns);
      field.current?.focus();
    },
    [busy, chatId, data, play],
  );
  const ask = useCallback((q: string) => send(q), [send]);

  const actions: BlockActions = {
    onAsk: ask,
    onPickDesign: (id, label) => {
      setMessages((m) => [...m, { id: newMessageId(), from: "me", blocks: [{ kind: "text", text: `Let’s go with ${id}.` }], at: Date.now() }]);
      play(pickDesign(id, label, data));
    },
    handedOff,
    data,
  };

  // Every change to the open chat is saved, so New chat never loses it. Just reopening one doesn't count as a change.
  useEffect(() => {
    if (!chatId || messages.length === 0 || messages === loaded.current) return;
    saveChat({ id: chatId, title: titleOf(messages), updatedAt: Date.now(), messages, bot: "pm" });
  }, [chatId, messages]);

  const saved = useSavedChats();
  const seeds = useMemo(() => seedChats(data), [data]);
  // Your chats with the PM, then the examples. Chats saved on an agent's own page (now gone) stay out of the list.
  const chats: ListedChat[] = [
    ...saved.filter((c) => !c.deleted && (c.bot ?? "pm") === "pm"),
    ...seeds.filter((s) => !saved.some((c) => c.id === s.id)),
  ];

  /** Stops the bots mid-answer: nothing more arrives for this question. */
  const stop = () => {
    const wasBusy = busy;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setThinking(null);
    setBusy(false);
    if (wasBusy) setAnnounce("Stopped.");
  };

  const reset = () => {
    stop();
    loaded.current = null;
    stick.current = true;
    lastTop.current = 0;
    scroller.current?.scrollTo({ top: 0 });
    setMessages([]);
    setChatId(null);
    setLiveIds(new Set());
    setHandedOff(new Set());
    field.current?.focus();
  };

  // Reopen a past chat as it was (no streaming), ready to carry on.
  const openChat = (chat: ListedChat) => {
    stop();
    loaded.current = chat.messages;
    stick.current = true;
    setMessages(chat.messages);
    setChatId(chat.id);
    setLiveIds(new Set());
    // Everything handed out in a past chat has come back (and older chats where bots spoke for themselves).
    setHandedOff(new Set(chat.messages.flatMap((m) => [...(m.from === "me" ? [] : [m.from]), ...m.blocks.flatMap((b) => (b.kind === "handoff" ? [b.to] : []))])));
  };

  // The open chat lives in the address (?chat=…), so Back from a story it linked to, or a reload, brings it back.
  // Saved chats only arrive after hydration, so the one asked for is remembered until it can be found.
  const wanted = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (wanted.current === undefined) wanted.current = new URL(window.location.href).searchParams.get("chat");
    if (!wanted.current || chatId) return;
    const chat = chats.find((c) => c.id === wanted.current);
    if (!chat) return;
    wanted.current = null;
    openChat(chat);
  });
  useEffect(() => {
    if (chatId) wanted.current = null;
    if (wanted.current) return; // still waiting to reopen it: leave the address alone
    const url = new URL(window.location.href);
    if (url.searchParams.get("chat") === chatId) return;
    if (chatId) url.searchParams.set("chat", chatId);
    else url.searchParams.delete("chat");
    window.history.replaceState(window.history.state, "", url);
  }, [chatId]);

  const removeChat = (chat: ListedChat) => {
    deleteChat(chat.id);
    if (chat.id === chatId) reset();
  };

  const lastBot = [...messages].reverse().find((m) => m.from !== "me")?.id;
  const title = messages.length ? titleOf(messages) : "";

  return (
    // A soft wash behind floating panels, after the references: cool at the top left, warm at the bottom right.
    <main
      id="main"
      className="h-[calc(100dvh-var(--bar-h))] p-2 lg:p-4"
      style={{
        background:
          // The two colours follow Manual | Auto (src/components/mode/mode.css); without it, they're these.
          "radial-gradient(60% 55% at 0% 0%, var(--wash-cool, #E9EEFA) 0%, transparent 70%), radial-gradient(55% 60% at 100% 100%, var(--wash-warm, #FBE3D6) 0%, transparent 72%), var(--wash-floor)",
      }}
    >
      {/* Fills the screen at any desktop width; the conversation itself stays a readable column. */}
      <div className="flex h-full gap-4">
        <section
          aria-label="Ask PM"
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] bg-card/85 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_rgb(0_0_0/0.05)] ring-1 ring-[var(--ring)] backdrop-blur-xl"
        >
          {/* Which chat this is, then New chat and every past chat (the clock), at every width. On the welcome it floats over
              the top of the scroll area, which starts under it, so the PM's glow has room above it instead of a cut edge. */}
          <div className={`flex h-14 flex-none items-center gap-2 px-5 ${messages.length === 0 ? "absolute inset-x-0 top-0 z-(--z-sticky)" : ""}`}>
            <p className="min-w-0 flex-1 truncate text-[14px] leading-5 font-medium text-[var(--tx)]" title={title}>
              {title}
            </p>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-8 flex-none items-center gap-1.5 rounded-lg bg-field px-3 text-[14px] pointer-coarse:h-11 leading-5 font-medium text-[var(--tx)] transition-colors duration-[120ms] hover:bg-field-hover active:translate-y-px"
            >
              <SquarePen aria-hidden="true" size={16} strokeWidth={1.75} />
              New chat
            </button>
            <ChatsMenu chats={chats} currentId={chatId} onOpen={openChat} onDelete={removeChat} />
          </div>

          <div className="relative min-h-0 flex-1">
            <div ref={scroller} onScroll={onScroll} className="h-full overflow-y-auto">
              <div className={`mx-auto flex min-h-full w-full max-w-[720px] flex-col px-6 ${messages.length === 0 ? "pt-14" : ""}`}>
                {messages.length === 0 ? (
                  <Welcome data={data} onAsk={ask} />
                ) : (
                  <div ref={thread} className="space-y-7 pt-3 pb-6">
                    {messages.map((m) =>
                      m.from === "me" ? (
                        <UserMessage key={m.id} message={m} />
                      ) : (
                        <BotMessage
                          key={m.id}
                          message={m}
                          stream={!reduced && m.id === lastBot && liveIds.has(m.id)}
                          newest={m.id === lastBot}
                          actions={actions}
                        />
                      ),
                    )}
                    {thinking && <Thinking from={thinking.from} wait={thinking.wait} />}
                  </div>
                )}
              </div>
            </div>
            {!atBottom && messages.length > 0 && (
              <button
                type="button"
                onClick={toLatest}
                className={`absolute bottom-3 left-1/2 inline-flex h-8 -translate-x-1/2 pointer-coarse:h-11 pointer-coarse:px-4 items-center gap-1.5 rounded-full bg-card px-3 text-[13px] leading-[18px] text-[var(--tx)] shadow-[0_2px_8px_rgb(0_0_0/0.12),0_0_0_1px_rgb(0_0_0/0.05)] transition-colors hover:bg-[var(--fill-2)] ${styles.rise}`}
              >
                <ArrowDown aria-hidden="true" size={14} strokeWidth={2} />
                Latest
              </button>
            )}
          </div>

          <div className="px-4 pt-2 pb-4 sm:px-6">
            <Composer
              value={input}
              onChange={setInput}
              onSend={send}
              onStop={stop}
              busy={busy}
              fieldRef={field}
            />
            <p className="mt-2 text-center text-[12px] leading-4 text-[var(--tx2)]">PM answers from {data.project}’s stories and hands the work to the team · demo</p>
          </div>
        </section>

      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </main>
  );
}
