import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Activity, ChevronDown, FileText, GitPullRequest, History, MonitorPlay, Paperclip, Stamp, type LucideIcon } from "lucide-react";
import { Collapse } from "./Collapse";

/** Each box's mark beside its name, so the column reads at a glance even folded (Shubham, 30 Nov: "they can easily
 *  catch where is what"). Coloured only where the colour means something (DESIGN.md §2.7): the pages are the Asker's
 *  work (blue), the preview the Builder's (orange); the rest stay a faint neutral, the pull request too (Shubham, 4 Dec: its
 *  black tile stood out against the faint ones). */
const MARK: Record<string, { icon: LucideIcon; tile: string }> = {
  status: { icon: Activity, tile: "bg-field text-[var(--tx)]" },
  decisions: { icon: Stamp, tile: "bg-field text-[var(--tx)]" },
  pages: { icon: FileText, tile: "bg-bot-asker-bg text-bot-asker" },
  preview: { icon: MonitorPlay, tile: "bg-bot-builder-bg text-bot-builder" },
  pr: { icon: GitPullRequest, tile: "bg-field text-[var(--tx)]" },
  files: { icon: Paperclip, tile: "bg-field text-[var(--tx)]" },
  history: { icon: History, tile: "bg-field text-[var(--tx)]" },
};

// One section of the story page's right-hand side: Status, Decisions, Pages, Preview, Pull request, Files, History. From 1024 px
// each is a white box of its own on the page's wash, with its name on top and a fold icon in the corner (Shubham, 27 Nov:
// "the status as a first white box, then Decisions, then pages … for all the sections there will be a collapsible
// icon"); all but Status, which is always open (30 Nov). Below 1024 px the same sections sit inside the tabs (the tablet's corner card, the phone's fold) as plain
// parts, always open, since a tab already shows one thing at a time.

/** Which boxes are open (Shubham, 2 Dec: "open the right side [boxes] only when the activities are going on … it will
 *  open the panel when the activity is going, and then it will close when it's done"). Status is always open, with no
 *  fold (30 Nov: "status are always open"). Every other box is folded, a title row each (27 Nov: "by default show them
 *  all collapsed"), opens by itself while something is going on in it (a page being written, a build, a preview
 *  running, something waiting on you, a pull request waiting to be merged) and folds again once that's done. Nothing
 *  carries over from one story to the next (until 2 Dec your opens and folds did, which kept boxes open with nothing
 *  going on in them): each story opens what's going on in it. */
type Choices = Record<string, boolean>;
const NONE: Choices = {};
interface Folds {
  /** Your own clicks on a box's name, and what leads into a box ("Read more in the plan" leads to Pages): open or
   *  folded until you leave the page, whatever starts or ends in it. */
  mine: Choices;
  /** Opened for a job asked for in the chat (a preview, a page): open until that job is done. */
  asked: Choices;
  /** What was going on in it has just ended: open a moment longer, so you see how it ended, then folded. */
  ended: Choices;
}
const EMPTY: Folds = { mine: NONE, asked: NONE, ended: NONE };
let folds = EMPTY;
const listeners = new Set<() => void>();

/** That moment, before a box folds once what was going on in it is done. */
const LINGER_MS = 1200;

const alwaysOpen = (id: string) => id === "status";
const isOpen = (f: Folds, id: string, busy: boolean) => alwaysOpen(id) || (f.mine[id] ?? (busy || Boolean(f.asked[id] || f.ended[id])));

const snapshot = () => folds;
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
function update(next: Partial<Folds>) {
  folds = { ...folds, ...next };
  listeners.forEach((fn) => fn());
}
/** `c` without `id`. */
function drop(c: Choices, id: string): Choices {
  if (!(id in c)) return c;
  const rest = { ...c };
  delete rest[id];
  return rest;
}

/** Your click on a box's name: open or folded until you leave the page. */
function toggle(id: string, open: boolean) {
  update({ mine: { ...folds.mine, [id]: !open }, asked: drop(folds.asked, id), ended: drop(folds.ended, id) });
}

/** Opens a box until you leave the page: something that leads into it ("Read more in the plan" leads to Pages). */
export function openSection(id: string) {
  if (folds.mine[id] !== true) update({ mine: { ...folds.mine, [id]: true } });
}

/** Opens a box for a job asked for in the chat (a preview, a page): it folds again once the job is done, like anything
 *  else going on in it. A fold of yours gives way, since you've just asked for what's in it. */
export function openForJob(id: string) {
  if (folds.asked[id] && folds.mine[id] !== false) return;
  update({ mine: folds.mine[id] === false ? drop(folds.mine, id) : folds.mine, asked: { ...folds.asked, [id]: true } });
}

/** Something new going on in a box (a task starts, or what's under way turns to you): a fold of yours gives way. */
function started(id: string) {
  if (folds.mine[id] === false || folds.ended[id]) update({ mine: folds.mine[id] === false ? drop(folds.mine, id) : folds.mine, ended: drop(folds.ended, id) });
}

/** What was going on in a box is done. Open only for that, it stays open a moment (`ended`), then folds; opened or
 *  folded by you, it stays as you left it. */
function finished(id: string) {
  if (!(id in folds.mine)) {
    if (!folds.ended[id]) update({ asked: drop(folds.asked, id), ended: { ...folds.ended, [id]: true } });
  } else if (folds.asked[id]) update({ asked: drop(folds.asked, id) });
}

function foldEnded(id: string) {
  if (folds.ended[id]) update({ ended: drop(folds.ended, id) });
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
   *  is open while this says something (it opens the moment it starts, or turns to you) and folds a moment after it
   *  goes back to nothing. */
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
  const box = useRef<HTMLElement>(null);
  // The server's page has only what's going on open, as the first paint does.
  const f = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const open = isOpen(f, id, Boolean(going));
  // What's going on in it, as it changes while you're here: something new opens it (a fold of yours gives way), and its
  // end folds it again, a moment later.
  const was = useRef(going);
  useEffect(() => {
    const before = was.current;
    was.current = going;
    if (going === before) return;
    if (going) started(id);
    else finished(id);
  }, [going, id]);
  // That moment: long enough to see how it ended, and held while you point at the box or work in it (a control you've
  // just used, words you're reading), so nothing folds away under you. A touch screen has no pointer resting on it, so
  // there only working in it holds it.
  const ending = boxed && Boolean(f.ended[id]);
  useEffect(() => {
    const el = box.current;
    if (!ending || !el) return;
    const canHover = window.matchMedia("(hover: hover)").matches;
    const held = () => (canHover && el.matches(":hover")) || el.contains(document.activeElement);
    let timer = 0;
    const foldSoon = (ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!held()) foldEnded(id);
      }, ms);
    };
    const left = () => foldSoon(400);
    foldSoon(LINGER_MS);
    el.addEventListener("pointerleave", left);
    el.addEventListener("focusout", left);
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener("pointerleave", left);
      el.removeEventListener("focusout", left);
    };
  }, [ending, id]);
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
    <section ref={box} id={`story-box-${id}`} aria-label={title} className="flex flex-none flex-col rounded-[24px] bg-white p-4">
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
