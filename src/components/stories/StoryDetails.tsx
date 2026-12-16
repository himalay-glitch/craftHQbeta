import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { CalendarDays, FolderGit2, PencilLine, X } from "lucide-react";
import type { FileRef, Segment } from "@/types/stories";
import { BTN_SECONDARY, ICON_BTN } from "./controls";
import { PersonAvatar } from "@/components/dashboard/PersonAvatar";
import { RichText } from "./RichText";
import { Files } from "./StoryThread";

import { Tip } from "./Tip";
// The whole story as it was written, to read (Shubham, 26 Nov: descriptions can run to a pasted spec, and the chat
// shows a long one as a card). Read-only: a change goes through the chat as a note, because once the plan is approved
// a changed story is an instruction to rebuild.
/** The reading modal (History): form size, its body scrolling inside; full screen on phones. */
export const DIALOG =
  "m-auto max-h-[min(760px,calc(100dvh-64px))] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-0 bg-card p-0 text-foreground ring-1 ring-border open:flex backdrop:bg-scrim " +
  "opacity-0 scale-98 transition-all transition-discrete duration-(--duration-base) ease-out " +
  "open:opacity-100 open:scale-100 starting:open:opacity-0 starting:open:scale-98 " +
  "backdrop:opacity-0 backdrop:transition-all backdrop:transition-discrete backdrop:duration-(--duration-base) " +
  "open:backdrop:opacity-100 starting:open:backdrop:opacity-0 " +
  "motion-reduce:transition-none motion-reduce:backdrop:transition-none " +
  "max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:rounded-none";

/** Story details is for reading a long story (Shubham, 30 Nov: "looking very text text"), so it's wider than a form:
 *  672 px (DESIGN.md §7.9's palette size) gives the words about 70 characters a line (§3.2), and taller. */
const READER = DIALOG.replace("max-w-xl", "max-w-2xl").replace("max-h-[min(760px,calc(100dvh-64px))]", "max-h-[min(860px,calc(100dvh-48px))]");

const SECTION = "m-0 text-xs font-medium text-muted-foreground";
const TEXT = "text-base text-pretty text-foreground";

export interface StoryBrief {
  /** "hq-23". */
  ref: string;
  title: string;
  /** The board column it's in now: "Planning". */
  column: string;
  why?: string;
  detail?: string;
  /** No why or detail kept apart (a hand-written conversation): the first message, as it was sent. */
  ask?: Segment[];
  files?: FileRef[];
  writtenBy?: string;
  writtenAt?: string;
  owner?: string;
  /** The owner's face. */
  ownerInitials?: string;
  /** "Typed in CraftHQ". */
  source?: string;
  /** "we-pop". */
  repository?: string;
}

interface StoryDetailsProps {
  open: boolean;
  onClose: () => void;
  brief: StoryBrief;
  /** The status pill from the page's header, so both say it the same way. */
  badge?: ReactNode;
  /** "Write a note": closes this and puts the cursor in the chat's message box. */
  onWriteNote: () => void;
  stories: { id: number; title: string }[];
}

/** Past this many characters (or three lines), the story shows in the chat as a card instead of its whole text. */
const LONG = 320;
/** A "why" this short is said in words above the card, and leads Story details under the title. */
const LEAD = 240;

/**
 * How a long story shows in the chat: its "why" as words, then a card with the details' first line and how much was
 * written. Null when it's short enough to read in the chat as it is.
 */
export function storyCardFor(b: StoryBrief): { lead?: string; preview: string; meta: string } | null {
  const ask = b.ask?.every((x) => typeof x === "string") ? (b.ask as string[]).join("") : undefined;
  const all = [b.why, b.detail].filter(Boolean).join("\n\n") || ask || "";
  if (all.length <= LONG && all.split("\n").filter((l) => l.trim()).length <= 3) return null;
  let lead: string | undefined;
  let body = all;
  if (b.detail) {
    lead = b.why && b.why.length <= LEAD ? b.why : undefined;
    if (lead) body = b.detail;
  } else {
    // A hand-written first message: its opening paragraph, when short, is said as words.
    const [first, ...rest] = all.split(/\n\s*\n/);
    if (rest.length > 0 && first.length <= LEAD) {
      lead = first;
      body = rest.join("\n\n");
    }
  }
  const preview = body.split("\n").map((l) => l.replace(/^\s*(?:#{1,6}|[-*•]|\d+[.)])\s+/, "").trim()).find(Boolean) ?? "";
  const words = all.trim().split(/\s+/).length;
  const files = b.files?.length ?? 0;
  const meta = [`${words.toLocaleString("en-US")} words`, files ? `${files} ${files === 1 ? "file" : "files"}` : ""].filter(Boolean).join(" · ");
  return { lead, preview, meta };
}

/** A web address, or another story ("hq-53"). */
const INLINE_RE = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])|\b(hq-\d+)\b/g;
const LIST_RE = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/;
const HEADING_RE = /^#{1,6}\s+(.*)$/;
/** "Created: heading Events…": a short name before a colon at the start of a point, read as its label. */
const LABEL_RE = /^([^.:]{1,28}):\s/;

/** Web addresses as links that open in a new tab, and other stories as links to them, with their name on hover. */
function inline(text: string, stories: { id: number; title: string }[]): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const i = m.index ?? 0;
    if (i > at) out.push(text.slice(at, i));
    if (m[1]) {
      out.push(
        <a key={i} href={m[1]} target="_blank" rel="noreferrer" className="break-all underline decoration-border-control-hover underline-offset-2 hover:decoration-current">
          {m[1]}
        </a>,
      );
    } else {
      const story = stories.find((s) => `hq-${s.id}` === m[2]);
      out.push(
        story ? (
          <Tip key={i} label={story.title}>
            <a
              href={`/stories/${m[2]}`}
              className="rounded-md bg-field px-1 py-px font-mono text-sm text-foreground transition-colors duration-(--duration-instant) hover:bg-field-hover"
            >
              {m[2]}
            </a>
          </Tip>
        ) : (
          m[2]
        ),
      );
    }
    at = i + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/** A point in a list: its label in medium weight when it starts with one ("Created:", "Interests / 관심사:"). */
function point(text: string, stories: { id: number; title: string }[]): ReactNode {
  const label = LABEL_RE.exec(text);
  if (!label || label[1].trim().split(/\s+/).length > 4) return inline(text, stories);
  return (
    <>
      <span className="font-medium">{label[1]}:</span> {inline(text.slice(label[0].length), stories)}
    </>
  );
}

type Item = { text: string; sub?: { ordered: boolean; items: string[] } };
export type Block = { kind: "p"; lines: string[] } | { kind: "h"; text: string } | { kind: "list"; ordered: boolean; items: Item[] };

/** Pasted text as blocks: paragraphs (blank lines between), "- " and "1. " lists (indented points nest under the one
 *  before, one level), and "## " headings from a spec. */
export function blocks(text: string): Block[] {
  const out: Block[] = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const last = out[out.length - 1];
    if (!line.trim()) {
      // A paragraph ends at a blank line; a list doesn't, so items with blank lines between them stay one list.
      if (last?.kind === "p" && last.lines.length > 0) out.push({ kind: "p", lines: [] });
      continue;
    }
    const heading = HEADING_RE.exec(line);
    const item = LIST_RE.exec(line);
    if (heading) out.push({ kind: "h", text: heading[1] });
    else if (item && item[1].length >= 2 && last?.kind === "list" && last.items.length > 0) {
      const parent = last.items[last.items.length - 1];
      if (parent.sub) parent.sub.items.push(item[3]);
      else parent.sub = { ordered: Boolean(item[2]), items: [item[3]] };
    } else if (item && last?.kind === "list" && last.ordered === Boolean(item[2])) last.items.push({ text: item[3] });
    else if (item) out.push({ kind: "list", ordered: Boolean(item[2]), items: [{ text: item[3] }] });
    else if (last?.kind === "p") last.lines.push(line);
    else out.push({ kind: "p", lines: [line] });
  }
  return out.filter((b) => b.kind !== "p" || b.lines.length > 0);
}

// Points read as a calm list: a small muted dot (a ring one level in), 8 px between them, and a nested list set in
// behind a hairline, as DESIGN.md's reader (the Docs pages) does it.
const DOT = "relative pl-5 before:absolute before:top-2.5 before:left-1 before:size-1.5 before:rounded-full before:bg-border-control-hover";
const RING = "relative pl-5 before:absolute before:top-2.5 before:left-1 before:size-1.5 before:rounded-full before:border before:border-border-control-hover";

function List({ ordered, items, stories, nested }: { ordered: boolean; items: Item[]; stories: { id: number; title: string }[]; nested?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`${TEXT} m-0 flex flex-col gap-2 p-0 ${ordered ? "list-decimal pl-6 marker:text-muted-foreground" : "list-none"} ${nested ? "mt-2 border-l border-border pl-3" : ""}`}>
      {items.map((it, j) => (
        <li key={j} className={ordered ? "pl-1" : nested ? RING : DOT}>
          {point(it.text, stories)}
          {it.sub && <List ordered={it.sub.ordered} items={it.sub.items.map((text) => ({ text }))} stories={stories} nested />}
        </li>
      ))}
    </Tag>
  );
}

/** A story's written text, set for reading: paragraphs, headings, lists (one level of nesting), links and story links. */
export function Prose({ text, stories = [] }: { text: string; stories?: { id: number; title: string }[] }) {
  return (
    <div className="flex max-w-prose flex-col gap-3">
      {blocks(text).map((b, i) =>
        b.kind === "h" ? (
          <h4 key={i} className="m-0 mt-3 text-base font-semibold text-foreground">
            {inline(b.text, stories)}
          </h4>
        ) : b.kind === "list" ? (
          <List key={i} ordered={b.ordered} items={b.items} stories={stories} />
        ) : (
          <p key={i} className={`${TEXT} m-0 whitespace-pre-wrap`}>
            {inline(b.lines.join("\n"), stories)}
          </p>
        ),
      )}
    </div>
  );
}

/** Who wrote it and who owns it, in one line: "Written by Skye Rao · Nov 14 · Owner rtdp". */
export function byline({ writtenBy, writtenAt, owner }: StoryBrief) {
  const parts: string[] = [];
  if (writtenBy) parts.push(`Written by ${writtenBy}`);
  if (writtenAt) parts.push(writtenAt);
  if (owner && owner !== writtenBy) parts.push(`Owner ${owner}`);
  return parts.join(" · ");
}

/** One fact under the title: a muted name, then its value. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <dt className="flex-none text-muted-foreground">{label}</dt>
      <dd className="m-0 flex min-w-0 items-center gap-1.5 text-foreground">{children}</dd>
    </div>
  );
}

/**
 * "Story details", set for reading a long story (Shubham, 30 Nov: "show the popup more beautifully, now it's looking
 * very text text"). On top: the ID and the status pill, the title as a page title, the short "why" as its lead, and a
 * row of facts (owner, when it was written, where it came from, the repository). A thin bar under them fills as you
 * read. Then everything else that was written, as a document: paragraphs, headings, calm lists, links, and other
 * stories as links ("hq-53"), with how long it is and how long it takes to read. Then the files, and a way to write a
 * note. Opened from the story's name at the top of its page, from ⋯ and from the Story details card in the chat.
 */
export function StoryDetails({ open, onClose, brief, badge, onWriteNote, stories }: StoryDetailsProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // A hairline (with the reading bar) under the header and over the footer only while the body scrolls (DESIGN.md §7.9).
  const [scrolls, setScrolls] = useState(false);

  // Keep the native dialog in step with `open`; the page behind holds still.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      bodyRef.current?.scrollTo({ top: 0 });
      if (barRef.current) barRef.current.style.transform = "scaleX(0)";
    } else if (!open && dialog.open) {
      dialog.close();
    }
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    const body = bodyRef.current;
    const measure = () => setScrolls(Boolean(body && body.scrollHeight > body.clientHeight + 1));
    measure();
    const observer = new ResizeObserver(measure);
    if (body) observer.observe(body);
    return () => {
      root.style.overflow = previous;
      observer.disconnect();
    };
  }, [open]);

  // How far you've read, as the bar's width: set straight on the bar, so scrolling doesn't redraw the story.
  const onScroll = () => {
    const body = bodyRef.current;
    const bar = barRef.current;
    if (!body || !bar) return;
    const room = body.scrollHeight - body.clientHeight;
    bar.style.transform = `scaleX(${room > 0 ? Math.min(1, body.scrollTop / room) : 0})`;
  };

  // Nothing can be lost here, so a click on the scrim closes it.
  const onScrimClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const written = Boolean(brief.why || brief.detail || (brief.ask && brief.ask.length > 0));
  // A short "why" leads under the title; a long one is the body's first section.
  const lead = brief.why && brief.why.length <= LEAD ? brief.why : undefined;
  const askText = brief.ask?.every((s) => typeof s === "string") ? brief.ask.join("") : undefined;
  const words = ([brief.why, brief.detail].filter(Boolean).join(" ") || askText || "").trim().split(/\s+/).filter(Boolean).length;
  // About 230 words a minute.
  const minutes = Math.max(1, Math.round(words / 230));
  const sameWriter = brief.writtenBy && brief.writtenBy === brief.owner;

  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={() => open && onClose()} onClick={onScrimClick} className={READER}>
      <header className="flex-none px-6 pt-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 flex-none items-center rounded-md bg-field px-1.5 font-mono text-xs text-muted-foreground">{brief.ref}</span>
          {badge ?? <span className="text-xs text-muted-foreground">{brief.column}</span>}
          <span className="flex-1" />
          <button type="button" aria-label="Close" onClick={onClose} className={`${ICON_BTN} -mr-2`}>
            <X aria-hidden="true" size={16} strokeWidth={1.75} />
          </button>
        </div>
        <h2 id={titleId} className="m-0 mt-3 text-xl font-semibold tracking-title text-pretty break-words">
          {brief.title}
        </h2>
        {lead && <p className="m-0 mt-2 max-w-prose text-base text-pretty text-muted-foreground">{lead}</p>}
        <dl className="m-0 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          {brief.owner && (
            <Fact label="Owner">
              {brief.ownerInitials && <PersonAvatar initials={brief.ownerInitials} />}
              <span className="truncate">{brief.owner}</span>
            </Fact>
          )}
          {(brief.writtenBy || brief.writtenAt) && (
            <Fact label="Written">
              <CalendarDays aria-hidden="true" size={14} strokeWidth={1.75} className="flex-none text-muted-foreground" />
              <span className="truncate">{[sameWriter ? undefined : brief.writtenBy && `by ${brief.writtenBy}`, brief.writtenAt].filter(Boolean).join(", ")}</span>
            </Fact>
          )}
          {brief.source && (
            <Fact label="Source">
              <span className="truncate">{brief.source}</span>
            </Fact>
          )}
          {brief.repository && (
            <Fact label="Repository">
              <FolderGit2 aria-hidden="true" size={14} strokeWidth={1.75} className="flex-none text-muted-foreground" />
              <span className="truncate font-mono">{brief.repository}</span>
            </Fact>
          )}
        </dl>
        {/* The reading bar: blue fills it as you read (DESIGN.md §3.1: progress bars are the one blue that isn't a
            button). Only when there's more than fits. */}
        <div aria-hidden="true" className={`relative mt-4 h-px ${scrolls ? "bg-border" : ""}`}>
          {scrolls && (
            <div
              ref={barRef}
              style={{ transform: "scaleX(0)" }}
              className="absolute inset-x-0 -top-px h-0.5 origin-left rounded-full bg-primary transition-transform duration-(--duration-instant) ease-linear motion-reduce:transition-none"
            />
          )}
        </div>
      </header>

      {/* tabIndex: the long text scrolls with the keyboard too. */}
      <div ref={bodyRef} tabIndex={-1} onScroll={onScroll} className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-6 pt-5 pb-8 outline-none">
        {brief.why && !lead && (
          <section className="flex flex-col gap-2">
            <h3 className={SECTION}>Why it matters</h3>
            <Prose text={brief.why} stories={stories} />
          </section>
        )}
        {(brief.detail || (!brief.why && brief.ask && brief.ask.length > 0)) && (
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline gap-3">
              <h3 className={`${SECTION} flex-1`}>{brief.detail ? "Details" : "The story"}</h3>
              <p className="m-0 text-xs text-muted-foreground tabular-nums">
                {words.toLocaleString("en-US")} words · {minutes} min read
              </p>
            </div>
            {brief.detail ? (
              <Prose text={brief.detail} stories={stories} />
            ) : askText !== undefined ? (
              <Prose text={askText} stories={stories} />
            ) : (
              <p className={`${TEXT} m-0 max-w-prose whitespace-pre-wrap`}>
                <RichText segments={brief.ask ?? []} stories={stories} />
              </p>
            )}
          </section>
        )}
        {!written && <p className={`${TEXT} m-0 text-muted-foreground`}>Only the title was written. The rest of the story is in the chat.</p>}
        {brief.files && brief.files.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className={SECTION}>Files</h3>
            <Files files={brief.files} mine={false} />
          </section>
        )}
      </div>

      <footer className={`flex flex-none items-center gap-3 px-6 py-4 max-sm:pb-[max(16px,env(safe-area-inset-bottom))] ${scrolls ? "border-t border-border" : ""}`}>
        <p className="m-0 min-w-0 flex-1 text-sm text-muted-foreground">To change something, say it in the chat.</p>
        <button type="button" onClick={onWriteNote} className={BTN_SECONDARY}>
          <PencilLine aria-hidden="true" size={16} strokeWidth={1.75} />
          Write a note
        </button>
      </footer>
    </dialog>
  );
}

