import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Activity, ChevronDown, FileText, GitPullRequest, History, MonitorPlay, Paperclip, Stamp, type LucideIcon } from "lucide-react";
import { Collapse } from "./Collapse";

/** Each box's mark beside its name, so the column reads at a glance even folded (Shubham, 30 Nov: "they can easily
 *  catch where is what"). Coloured only where the colour means something (DESIGN.md §2.7): the pages are the Asker's
 *  work (blue), the preview the Builder's (orange), the pull request sits on GitHub's dark; the rest stay neutral. */
const MARK: Record<string, { icon: LucideIcon; tile: string }> = {
  status: { icon: Activity, tile: "bg-field text-[var(--tx)]" },
  decisions: { icon: Stamp, tile: "bg-field text-[var(--tx)]" },
  pages: { icon: FileText, tile: "bg-bot-asker-bg text-bot-asker" },
  preview: { icon: MonitorPlay, tile: "bg-bot-builder-bg text-bot-builder" },
  pr: { icon: GitPullRequest, tile: "bg-[#141416] text-white" },
  files: { icon: Paperclip, tile: "bg-field text-[var(--tx)]" },
  history: { icon: History, tile: "bg-field text-[var(--tx)]" },
};

// One section of the story page's right-hand side: Status, Decisions, Pages, Preview, Pull request, Files, History. From 1024 px
// each is a white box of its own on the page's wash, with its name on top and a fold icon in the corner (Shubham, 27 Nov:
// "the status as a first white box, then Decisions, then pages … for all the sections there will be a collapsible
// icon"); all but Status, which is always open (30 Nov). Below 1024 px the same sections sit inside the tabs (the tablet's corner card, the phone's fold) as plain
// parts, always open, since a tab already shows one thing at a time.

/** What someone opened or folded, kept in this browser, so it stays that way on every story. */
const KEY = "crafthq:story-sections";
type Choices = Record<string, boolean>;
const NONE: Choices = {};
/** Two layers: `kept`, your own opens and folds, saved; and `now`, what changed on this page: your clicks, and what
 *  opened for you (a task started in it, or something led into it). `now` isn't saved, so a box opened for you doesn't
 *  stay open on every other story; each story opens what's going on in it. */
interface Folds {
  kept: Choices;
  now: Choices;
}
const EMPTY: Folds = { kept: NONE, now: NONE };
let folds: Folds | null = null;
const listeners = new Set<() => void>();

/** Status is always open, with no fold (Shubham, 30 Nov: "status are always open"). The rest start folded, a title row
 *  each (27 Nov: "by default show them all collapsed"), and open by themselves while a task is going on in them (30 Nov:
 *  "whatever task are going on, open them at that time"): already open when the page opens on one, and opened the
 *  moment one starts. */
const alwaysOpen = (id: string) => id === "status";
const isOpen = (f: Folds, id: string, busyAtLoad: boolean) => alwaysOpen(id) || (f.now[id] ?? (busyAtLoad || (f.kept[id] ?? false)));

function read(): Choices {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return NONE;
    return Object.fromEntries(Object.entries(saved).filter((e): e is [string, boolean] => typeof e[1] === "boolean"));
  } catch {
    return NONE; // storage blocked or not JSON: the defaults
  }
}
const snapshot = () => (folds ??= { kept: read(), now: NONE });
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
function update(next: Folds, keep: boolean) {
  folds = next;
  if (keep) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next.kept));
    } catch {
      // Storage blocked: it holds until the page is left, nothing else.
    }
  }
  listeners.forEach((fn) => fn());
}
/** Your own click on a box's title: kept, so it stays that way on every story. */
function toggle(id: string, open: boolean) {
  const f = snapshot();
  update({ kept: { ...f.kept, [id]: !open }, now: { ...f.now, [id]: !open } }, true);
}

/** Opens a box for you, on this page only: a task starting in it, or something that leads into it ("Read more in the
 *  plan" leads to Pages; a preview asked for in the chat starts in Preview). */
export function openSection(id: string) {
  const f = snapshot();
  if (f.now[id] !== true) update({ ...f, now: { ...f.now, [id]: true } }, false);
}

interface PanelSectionProps {
  /** "status", "pages": names its box (`story-box-pages`) and its fold. */
  id: string;
  title: string;
  /** After the name: "· 2". */
  count?: number;
  /** In the title row, always there: Decisions' "1 open". */
  extra?: ReactNode;
  /** In the title row only while it's folded: what it would say, in a few words, so folding hides nothing important. */
  summary?: ReactNode;
  /** What's going on in it, in a few words ("In progress", "Waiting on you", "Stopped"), or nothing. From 1024 px the box
   *  opens by itself whenever this becomes something new, so a task that starts, or turns to you, is in view. */
  going?: string;
  /** From 1024 px: a white box that folds. Otherwise a plain part inside a tab, always open. */
  boxed?: boolean;
  /** In a tab that already says the name (Status): the name stays for screen readers only. */
  titleHidden?: boolean;
  children: ReactNode;
}

const TITLE = "m-0 flex min-w-0 items-center gap-1.5 text-xs font-medium text-[var(--tx2)]";
/** A box's name: dark and a size up from the parts' names inside tabs, next to its mark. */
const HEAD = "m-0 flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[var(--tx)]";

export function PanelSection({ id, title, count, extra, summary, going, boxed = false, titleHidden = false, children }: PanelSectionProps) {
  const bodyId = useId();
  // Something going on when it first appeared: open from the start, rather than growing open as the page settles.
  const [busyAtLoad] = useState(Boolean(going));
  // The defaults until the browser says otherwise, so the server's page and the first paint agree.
  const open = isOpen(useSyncExternalStore(subscribe, snapshot, () => EMPTY), id, busyAtLoad);
  // Something new going on in it while you're here (a task starts, or what's under way turns to you) opens it, at that
  // moment. It doesn't fold when the task ends (what it made is what you'd look at next), and a fold of yours holds until
  // the next change.
  const was = useRef(going);
  useEffect(() => {
    if (going && going !== was.current) openSection(id);
    was.current = going;
  }, [going, id]);
  const fixed = alwaysOpen(id);
  const name = (
    <>
      {title}
      {count !== undefined && <span className="font-normal text-[var(--tx2)] tabular-nums">· {count}</span>}
    </>
  );

  if (!boxed) {
    return (
      <section aria-label={title} className="flex flex-col">
        {titleHidden ? (
          <h3 className="sr-only">{title}</h3>
        ) : (
          <div className="flex h-6 items-center justify-between gap-2">
            <h3 className={TITLE}>{name}</h3>
            {extra}
          </div>
        )}
        {children}
      </section>
    );
  }

  const mark = MARK[id];
  // No outline (Shubham, 30 Nov: "do we really need the grey outline … on the cards?"): white on the page's grey wash,
  // with the gap between boxes, already sets each apart. DESIGN.md §3.5: separate with one method at a time, never all
  // three. A line stays only where white sits on white or floats over the page (decision cards, menus, dialogs).
  return (
    <section id={`story-box-${id}`} aria-label={title} className="flex flex-none flex-col rounded-[24px] bg-white p-4">
      {/* The whole title row folds and opens it, the arrow included: the name is the button, stretched over the row
          (`after:`, above the arrow: a turned icon would otherwise sit on top of it and swallow the click), so a badge in
          the row stays a button of its own, above that. */}
      <div className="group/head relative flex h-7 items-center gap-2 pointer-coarse:h-11">
        {mark && (
          <span aria-hidden="true" className={`flex size-7 flex-none items-center justify-center rounded-[9px] ${mark.tile}`}>
            <mark.icon size={15} strokeWidth={1.75} />
          </span>
        )}
        {/* Status has no fold: its name is a plain heading, so nothing in its row looks like it would close it. */}
        <h3 className={HEAD}>
          {fixed ? (
            name
          ) : (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => toggle(id, open)}
              className="flex items-center gap-1.5 rounded-[4px] outline-none transition-colors duration-[120ms] group-hover/head:text-[var(--tx)] after:absolute after:-inset-x-2 after:-inset-y-1 after:z-[1] after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-[var(--cta)]"
            >
              {name}
            </button>
          )}
        </h3>
        <span className="min-w-0 flex-1 truncate text-right text-xs text-[var(--tx2)]">{!open && summary}</span>
        {extra && <span className="relative z-10 flex flex-none items-center">{extra}</span>}
        {!fixed && (
          <ChevronDown
            aria-hidden="true"
            size={16}
            strokeWidth={1.75}
            className={`pointer-events-none flex-none text-[var(--tx2)] transition-[transform,color] duration-[120ms] group-hover/head:text-[var(--tx)] motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        )}
      </div>
      {/* A size container, so a preview's line lays out by the box's own width. It grows open and folds shut
          (Collapse) rather than appearing at once. */}
      <Collapse open={open} id={bodyId} className="@container">
        <div className="flex flex-col">{children}</div>
      </Collapse>
    </section>
  );
}
