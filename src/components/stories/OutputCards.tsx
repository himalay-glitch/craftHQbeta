import { useId, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronRight, CircleCheck, Database, FlaskConical, GitBranch, GitMerge, GitPullRequest, LoaderCircle, X } from "lucide-react";
import type { NeedKind } from "@/types/dashboard";
import type { ActivityItem, PreviewActions } from "@/types/stories";
import { isProof, OPENS } from "./activity";
import { elapsed, useNow } from "./clock";
import { Collapse } from "./Collapse";
import { usePausedMotion } from "./motion-pref";
import { PreviewBar } from "./PreviewControl";
import scene from "./StatusScene.module.css";

import { Tip } from "./Tip";
// What the story made, each part drawn as what it holds (Shubham, 30 Nov: "they have a different design for each and
// every card; ours look the same, just the text changes"). Pages are sheets of paper, the preview is a screen, the code
// is a dark editor. The colour says who made it (DESIGN.md §2.7, a robot's hue means that robot): the pages are the
// Asker's (blue), the screens the Builder's (orange). State keeps its own tones: green running or passed, amber waiting
// on you, red stopped. What's under way moves (a page writing itself, a build typing), and holds still under reduced
// motion or "Pause animations".

/** Repeats stop under "Pause animations" or reduced motion: the class that holds them (StatusScene.module.css). */
function useHold() {
  const reduce = Boolean(useReducedMotion());
  const paused = usePausedMotion();
  return reduce || paused ? scene.hold : "";
}

const turn = (i: number) => `${scene.write} ${scene[`s${i}`]}`;
const INK = { fill: "none", stroke: "currentColor", strokeLinecap: "round" } as const;
/** A sheet or a screen is the card's own colour: white in light, the card's night grey in dark (DESIGN-SYSTEM.md §3.1). */
const PAPER = "var(--card)";

// ---- Pages: a sheet each ----

/** A page as a sheet peeking up from the bottom of its tile: the specification in lines of text under a heading, the
 *  engineering page in indented lines like code. While it's being written its lines write themselves in. */
function Sheet({ engineering, writing, failed }: { engineering: boolean; writing: boolean; failed: boolean }) {
  const hold = useHold();
  const lines = engineering
    ? [
        [36, 46, 24],
        [42, 54, 34],
        [42, 62, 26],
        [48, 70, 20],
        [36, 78, 30],
      ]
    : [
        [36, 46, 46],
        [36, 54, 38],
        [36, 62, 46],
        [36, 70, 30],
        [36, 78, 40],
      ];
  return (
    <span aria-hidden="true" className={`relative block aspect-[4/3] overflow-hidden rounded-xl ${failed ? "bg-danger-tint text-danger-ink" : "bg-field text-muted-foreground"}`}>
      <svg viewBox="0 0 120 90" className={`absolute inset-0 size-full ${hold}`}>
        <rect x="24" y="14" width="72" height="90" rx="7" fill={PAPER} stroke="currentColor" strokeOpacity={0.22} strokeWidth={1.5} />
        {engineering ? (
          <text x="35" y="34" fill="currentColor" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fontWeight="600">
            {"{ }"}
          </text>
        ) : (
          <path {...INK} d="M36 31h24" strokeWidth={5} />
        )}
        {lines.map(([x, y, w], i) =>
          writing ? (
            <path key={y} {...INK} d={`M${x} ${y}h${w}`} pathLength={1} strokeWidth={3} strokeOpacity={0.5} className={turn(i)} />
          ) : (
            <path key={y} {...INK} d={`M${x} ${y}h${w}`} strokeWidth={3} strokeOpacity={0.45} />
          ),
        )}
      </svg>
    </span>
  );
}

/** One page: its sheet, its name, and where it stands. It opens the page (once the API serves it). */
export function PageCard({ item, proof, onSoon }: { item: ActivityItem; proof: boolean; onSoon: (m: string) => void }) {
  const working = item.state === "working";
  const now = useNow(working && item.startedAt !== undefined);
  const time = working && now && item.startedAt !== undefined ? elapsed(now - item.startedAt) : null;
  const engineering = item.kind === "engineering";
  const opens = OPENS[item.kind];
  return (
    <Tip label={`${item.title} · ${item.detail}`}>
      <button
        type="button"
        onClick={() => opens && onSoon(opens)}
        className="group flex w-full min-w-0 flex-col gap-2 rounded-2xl p-1.5 text-left transition-colors duration-(--duration-instant) hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
      >
        <Sheet engineering={engineering} writing={working} failed={item.state === "failed"} />
        <span className="block min-w-0 px-1 pb-0.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <span className="min-w-0 truncate">{engineering ? "Engineering" : "Specification"}</span>
            {proof && (
              <>
                <span aria-hidden="true" className="size-1.5 flex-none rounded-full bg-warning" />
                <span className="sr-only">, waiting on you</span>
              </>
            )}
          </span>
          <span className={`block truncate text-xs tabular-nums ${item.state === "failed" ? "text-danger-ink" : "text-muted-foreground"}`}>
            {time ? `${item.detail} · ${time}` : item.detail}
          </span>
        </span>
      </button>
    </Tip>
  );
}

/** No pages yet: a dashed sheet where they'll be, and when they come. */
export function PageSlot({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="grid grid-cols-2 items-center gap-3">
      <span aria-hidden="true" className="block aspect-[4/3] rounded-xl border border-dashed border-border-strong" />
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium text-muted-foreground">{title}</span>
        {detail && <span className="text-xs text-pretty text-muted-foreground">{detail}</span>}
      </span>
    </div>
  );
}

// ---- Preview: a screen ----

/** A small screen: a browser window on web, a phone on mobile, with a sign-in-like page sketched in it. */
function Screen({ mobile, starting }: { mobile: boolean; starting: boolean }) {
  const hold = useHold();
  return (
    <svg viewBox="0 0 240 112" aria-hidden="true" className={`block w-full ${hold}`}>
      {mobile ? (
        <>
          <rect x="92" y="10" width="56" height="112" rx="12" fill={PAPER} stroke="currentColor" strokeOpacity={0.28} strokeWidth={1.5} />
          <path {...INK} d="M112 20h16" strokeWidth={3} strokeOpacity={0.3} />
          <circle cx="120" cy="42" r="7" fill="currentColor" fillOpacity={0.3} />
          <rect x="102" y="58" width="36" height="8" rx="4" fill="currentColor" fillOpacity={0.14} />
          <rect x="102" y="70" width="36" height="8" rx="4" fill="currentColor" fillOpacity={0.14} />
          <rect x="102" y="84" width="36" height="9" rx="4.5" fill="currentColor" fillOpacity={0.85} />
        </>
      ) : (
        <>
          <rect x="22" y="14" width="196" height="110" rx="10" fill={PAPER} stroke="currentColor" strokeOpacity={0.28} strokeWidth={1.5} />
          <path {...INK} d="M22 30h196" strokeOpacity={0.15} strokeWidth={1.5} />
          {[34, 42, 50].map((x) => (
            <circle key={x} cx={x} cy="22" r="2.4" fill="currentColor" fillOpacity={0.35} />
          ))}
          <rect x="66" y="22" width="108" height="0.1" fill="none" />
          <circle cx="120" cy="48" r="8" fill="currentColor" fillOpacity={0.3} />
          <rect x="88" y="64" width="64" height="9" rx="4.5" fill="currentColor" fillOpacity={0.14} />
          <rect x="88" y="77" width="64" height="9" rx="4.5" fill="currentColor" fillOpacity={0.14} />
          <rect x="88" y="92" width="64" height="10" rx="5" fill="currentColor" fillOpacity={0.85} />
        </>
      )}
      {starting && <rect x="14" y="14" width="212" height="2.5" rx="1.25" fill="currentColor" fillOpacity={0.6} className={scene.sweep} />}
    </svg>
  );
}

const DEVICE: Record<string, string> = { web: "web", mobile: "mobile" };

const refs = (ids: number[]) => ids.map((id) => `hq-${id}`).join(", ");

/**
 * Under a preview's controls: what it was built from, and whether what you make in it is kept (20 Nov notes: "label
 * every preview", and say that a story's preview doesn't save what you create while the whole app does). A story's
 * preview is test mode, on main as it was when the story was built; the whole app runs on the latest main, with real
 * sign-in, and names what main has gained since this story was built.
 */
function PreviewFacts({ item }: { item: ActivityItem }) {
  const app = item.scope === "app";
  const at = /^[A-Z][a-z]{2} \d/.test(item.at) ? item.at : item.at.toLowerCase();
  const DataIcon = app ? Database : FlaskConical;
  return (
    <p className="m-0 flex flex-col gap-0.5 px-0.5 text-xs text-pretty text-muted-foreground">
      <span>{app ? `Latest main, with this story${item.alsoIn?.length ? ` · includes ${refs(item.alsoIn)}, merged since` : ""}` : `Built ${at} from main`}</span>
      <span className="inline-flex items-center gap-1">
        <DataIcon aria-hidden="true" size={12} strokeWidth={1.75} className="flex-none" />
        {app ? "Real sign-in: what you create is saved" : "Test mode: nothing you create is saved"}
      </span>
    </p>
  );
}

/** The current preview: the screen this story is changing, big, and its controls in one row under it. Live, it says
 *  so on the screen. Its name and the dot for "waiting on you" are on the part's heading (Outputs). */
export function ScreenCard({ item, preview, onSoon }: { item: ActivityItem; preview: PreviewActions; onSoon: (m: string) => void }) {
  const where = DEVICE[item.device ?? "web"];
  const live = item.run === "on";
  const starting = item.run === "starting";
  return (
    <div className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-2xl bg-field text-muted-foreground">
        <Screen mobile={item.device === "mobile"} starting={starting} />
        {(live || starting) && (
          <span className="absolute top-2 left-2 inline-flex h-6 items-center gap-1.5 rounded-full bg-card px-2 text-xs font-medium text-foreground">
            {live ? (
              <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
            ) : (
              <LoaderCircle aria-hidden="true" size={12} strokeWidth={2} className="animate-spin [animation-duration:0.8s] motion-reduce:animate-none" />
            )}
            {live ? `Live on ${where}` : `Starting on ${where}`}
          </span>
        )}
      </div>
      <PreviewBar item={item} preview={preview} onSoon={onSoon} />
      <PreviewFacts item={item} />
    </div>
  );
}

/** Before it's built: where the screen will be, dashed, and when it comes. */
export function ScreenSlot({ text }: { text: string }) {
  return (
    <div className="flex aspect-[240/72] items-center justify-center rounded-2xl border border-dashed border-border-strong px-3 text-center text-xs text-muted-foreground">
      {text}
    </div>
  );
}

/** The final preview: the whole app, every screen, as a strip of them with this story's lit; the same control row
 *  under it as the current preview's, so the two line up. */
export function FinalCard({ item, preview, onSoon }: { item: ActivityItem; preview: PreviewActions; onSoon: (m: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden="true" className="grid h-14 grid-cols-6 gap-1.5 rounded-2xl bg-field p-2">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={`rounded-md ${i === 3 ? "bg-inverse" : "bg-card"}`} />
        ))}
      </span>
      <PreviewBar item={item} preview={preview} onSoon={onSoon} />
      <PreviewFacts item={item} />
    </div>
  );
}

/** Before the work is done: where the final preview will be, dashed, and when it comes. */
export function FinalSlot({ text }: { text: string }) {
  return (
    <div className="flex h-14 items-center justify-center rounded-2xl border border-dashed border-border-strong px-3 text-center text-xs text-muted-foreground">{text}</div>
  );
}

// ---- Code: a dark editor ----

const CODE_ROW = "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left";
const CODE_BUTTON = `${CODE_ROW} transition-colors duration-(--duration-instant) hover:bg-on-inverse/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-on-inverse/70`;

function CodeIcon({ item }: { item: ActivityItem }) {
  const props = { "aria-hidden": true, size: 15, strokeWidth: 1.75, className: "mt-0.5 flex-none" } as const;
  if (item.state === "failed") return <X {...props} className={`${props.className} text-on-inverse-danger`} />;
  if (item.kind === "pr") return /merged/i.test(item.detail) ? <GitMerge {...props} className={`${props.className} text-on-inverse-success`} /> : <GitPullRequest {...props} className={`${props.className} text-on-inverse/70`} />;
  if (item.kind === "main") return <GitBranch {...props} className={`${props.className} text-on-inverse/70`} />;
  return <CircleCheck {...props} className={`${props.className} text-on-inverse-success`} />;
}

/** "Pull request #259": the number in mono, as GitHub shows it. */
function CodeTitle({ item }: { item: ActivityItem }) {
  const pr = /^(Pull request) #(\d+)/.exec(item.title);
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-on-inverse">
      <span className="truncate">{pr ? pr[1] : item.title}</span>
      {pr && <span className="flex-none rounded-md bg-on-inverse/10 px-1.5 font-mono text-xs text-on-inverse/80">#{pr[2]}</span>}
    </span>
  );
}

/** A build under way: what it's doing, typing, with its cursor, its time, and its bar. */
function BuildLive({ item }: { item: ActivityItem }) {
  const hold = useHold();
  const now = useNow(item.startedAt !== undefined);
  const time = now && item.startedAt !== undefined ? elapsed(now - item.startedAt) : null;
  const failed = item.state === "failed";
  return (
    <div className={`${CODE_ROW} flex-col gap-1.5 ${hold}`}>
      <span className="flex w-full items-center gap-2 text-sm font-medium text-on-inverse">
        <span aria-hidden="true" className={`size-1.5 flex-none rounded-full ${failed ? "bg-on-inverse-danger" : "bg-on-inverse"}`} />
        {failed ? "Build stopped" : "Building"}
        {time && <span className="ml-auto font-mono text-xs font-normal text-on-inverse/60 tabular-nums">{time}</span>}
      </span>
      <span className={`font-mono text-xs ${failed ? "text-on-inverse-danger" : "text-on-inverse/70"}`}>
        {item.detail}
        {!failed && <span aria-hidden="true" className={`ml-1 inline-block h-3 w-1.5 translate-y-0.5 bg-on-inverse/80 ${scene.blink}`} />}
      </span>
      {item.progress && (
        <span
          role="progressbar"
          aria-label={`Build: ${item.progress.done} of ${item.progress.total} steps`}
          aria-valuemin={0}
          aria-valuemax={item.progress.total}
          aria-valuenow={item.progress.done}
          className="mt-0.5 block h-1 w-full overflow-hidden rounded-full bg-on-inverse/15"
        >
          <span
            className={`block h-full w-full origin-left rounded-full transition-transform duration-(--duration-slow) ease-out motion-reduce:transition-none ${failed ? "bg-on-inverse-danger" : "bg-primary"}`}
            style={{ transform: `scaleX(${item.progress.done / item.progress.total})` }}
          />
        </span>
      )}
    </div>
  );
}

function CodeLine({ item, proof, onSoon }: { item: ActivityItem; proof: boolean; onSoon: (m: string) => void }) {
  if ((item.kind === "build" || item.kind === "checks") && item.state !== "done") return <BuildLive item={item} />;
  const opens = OPENS[item.kind];
  const inside = (
    <>
      <CodeIcon item={item} />
      <span className="flex min-w-0 flex-1 flex-col">
        <CodeTitle item={item} />
        <span className={`text-xs text-pretty ${item.state === "failed" ? "text-on-inverse-danger" : "text-on-inverse/60"}`}>
          {item.detail}
          {proof && <span className="sr-only">, waiting on you</span>}
        </span>
      </span>
      {proof && <span aria-hidden="true" className="mt-1.5 size-1.5 flex-none rounded-full bg-warning" />}
      {opens && <ArrowUpRight aria-hidden="true" size={14} strokeWidth={2} className="mt-0.5 flex-none text-on-inverse/50" />}
    </>
  );
  return opens ? (
    <button type="button" onClick={() => onSoon(opens)} className={CODE_BUTTON}>
      {inside}
    </button>
  ) : (
    <div className={CODE_ROW}>{inside}</div>
  );
}

/** The build and its checks, folded into one line with a row of green marks, that opens into each of them. */
function ChecksLine({ items, proof }: { items: ActivityItem[]; proof: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={CODE_BUTTON}>
        <CircleCheck aria-hidden="true" size={15} strokeWidth={1.75} className="mt-0.5 flex-none text-on-inverse-success" />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-sm font-medium text-on-inverse">
            Build and checks
            {proof && <span className="sr-only">, waiting on you</span>}
          </span>
          <span aria-hidden="true" className="flex gap-1">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} className="size-2 rounded-xs bg-on-inverse-success/80" />
            ))}
          </span>
          <span className="text-xs text-on-inverse/60">All passed</span>
        </span>
        {proof && <span aria-hidden="true" className="mt-1.5 size-1.5 flex-none rounded-full bg-warning" />}
        <ChevronRight aria-hidden="true" size={14} strokeWidth={2} className={`mt-0.5 flex-none text-on-inverse/50 transition-transform duration-(--duration-instant) ${open ? "rotate-90" : ""}`} />
      </button>
      <Collapse open={open} id={id}>
        <ul className="m-0 mb-1.5 ml-4 flex list-none flex-col gap-1 border-l border-on-inverse/15 py-1 pl-5">
          {items.map((it) => (
            <li key={it.id} className="flex items-baseline gap-2 text-xs">
              <CircleCheck aria-hidden="true" size={12} strokeWidth={2} className="flex-none translate-y-0.5 text-on-inverse-success" />
              <Tip label={it.detail ? `${it.title} · ${it.detail}` : it.title}>
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                  <span className="max-w-full min-w-0 truncate font-medium text-on-inverse">{it.title}</span>
                  <span className="max-w-full min-w-0 truncate text-on-inverse/60">{it.detail}</span>
                </span>
              </Tip>
            </li>
          ))}
        </ul>
      </Collapse>
    </div>
  );
}

/** No code yet: the editor, empty but for a comment saying when it comes. */
export function CodeEmpty({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="mt-1 rounded-2xl bg-inverse px-3.5 py-3 font-mono text-xs leading-5 text-on-inverse/60">
      <p className="m-0">{`// ${title}`}</p>
      {detail && <p className="m-0">{`// ${detail}`}</p>}
    </div>
  );
}

/** The code part as a dark editor: the pull request, main, the build and its checks, one line each. */
export function CodePanel({ rows, checks, yours, onSoon }: { rows: ActivityItem[]; checks: ActivityItem[]; yours?: NeedKind; onSoon: (m: string) => void }) {
  return (
    <div className="mt-1 flex flex-col divide-y divide-on-inverse/10 overflow-hidden rounded-2xl bg-inverse p-1">
      {rows.map((it) => (
        <CodeLine key={it.id} item={it} proof={isProof(it, yours)} onSoon={onSoon} />
      ))}
      {checks.length > 0 && <ChecksLine items={checks} proof={checks.some((it) => isProof(it, yours))} />}
    </div>
  );
}
