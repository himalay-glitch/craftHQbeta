import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowUpRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  CircleExclamationPoint,
  CircleSlash,
  CircleX,
  Clock,
  Copy,
  Ellipsis,
  Eye,
  FileText,
  GitMerge,
  GitPullRequest,
  LoaderCircle,
  MessageCircleQuestionMark,
  MonitorPlay,
  Paperclip,
  Plus,
  Search,
  Stamp,
  Undo2,
  X,
} from "lucide-react";
import styles from "./design-system.module.css";

/*
 * The design system, drawn (DESIGN-SYSTEM.md §15, decision 22): every colour, type role and component CraftHQ uses,
 * from the live tokens in src/styles/globals.css. No value here is typed by hand: after the page loads, each sample
 * reads what the browser actually draws and writes it beside the sample, so this page can't drift from the code.
 *
 * Decision 22 builds the components from src/components/ui/, which doesn't exist yet (decision 5 waits on radix-ui).
 * Until it does, this page draws each component from §7 with the tokens alone and imports nothing from any area.
 */

type Probe = "backgroundColor" | "color" | "borderTopColor" | "boxShadow" | "borderTopLeftRadius" | "type";

// ---------- reading values from the page ----------

function hex(n: number) {
  return Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");
}

/** "rgb(47, 111, 237)", "rgba(0, 0, 0, 0.04)" or "color(srgb 0.18 0.43 0.93 / 0.08)" as "#2f6fed" or "#000000 at 4%". */
function colour(value: string) {
  const srgb = value.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/);
  const rgb = value.match(/rgba?\(([\d.]+),? ([\d.]+),? ([\d.]+)(?:,? \/? ?([\d.]+))?\)/);
  let r: number, g: number, b: number, a: number;
  if (srgb) [r, g, b, a] = [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, srgb[4] ? Number(srgb[4]) : 1];
  else if (rgb) [r, g, b, a] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] ? Number(rgb[4]) : 1];
  else return value;
  const h = `#${hex(r)}${hex(g)}${hex(b)}`;
  return a >= 0.999 ? h : `${h} at ${Math.round(a * 100)}%`;
}

function describe(el: HTMLElement, probe: Probe) {
  const cs = getComputedStyle(el);
  if (probe === "type") {
    const tracking = cs.letterSpacing === "normal" ? "" : ` · ${(parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize)).toFixed(2)}em`;
    return `${parseFloat(cs.fontSize)} / ${parseFloat(cs.lineHeight)} px · ${cs.fontWeight}${tracking}`;
  }
  // rounded-full is an infinite radius (Tailwind writes calc(infinity * 1px)), which the browser reports as 33554400px.
  if (probe === "borderTopLeftRadius") return parseFloat(cs.borderTopLeftRadius) > 9999 ? "fully round" : cs.borderTopLeftRadius;
  if (probe === "boxShadow") return shadows(cs.boxShadow);
  return colour(cs[probe]);
}

/** A box-shadow list as hex colours, without the empty layers Tailwind keeps in it (transparent, or 0 px every way). */
function shadows(value: string) {
  if (value === "none") return "none";
  const layers: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "(") depth++;
    else if (value[i] === ")") depth--;
    else if (value[i] === "," && depth === 0) {
      layers.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  layers.push(value.slice(start).trim());
  const shown = layers
    .map((layer) => layer.replace(/rgba?\([^)]*\)|color\([^)]*\)/g, (c) => colour(c)))
    .filter((layer) => !layer.includes(" at 0%") && !/^(0px ?)+(inset)?$/.test(layer.replace(/^#[0-9a-f]{6}( at \d+%)? /, "")));
  return shown.length ? shown.join(", ") : "none";
}

/** Fills every [data-out] with what its sample ([data-probe]) draws, and every [data-var] with a CSS variable. */
function useReadValues() {
  useEffect(() => {
    const fill = () => {
      for (const sample of document.querySelectorAll<HTMLElement>("[data-probe]")) {
        const out = sample.closest("[data-swatch]")?.querySelector<HTMLElement>("[data-out]");
        if (out) out.textContent = describe(sample, sample.dataset.probe as Probe);
      }
      const root = getComputedStyle(document.documentElement);
      for (const el of document.querySelectorAll<HTMLElement>("[data-var]")) el.textContent = root.getPropertyValue(el.dataset.var ?? "").trim();
    };
    // After the font has loaded, so the type samples measure the real thing.
    void document.fonts.ready.then(fill);
    fill();
  }, []);
}

// ---------- data: literal class names, so Tailwind generates each one ----------

type Item = { token: string; cls: string; use: string };

const SURFACES: Item[] = [
  { token: "--bg", cls: "bg-background", use: "The page" },
  { token: "--card", cls: "bg-card", use: "Cards, panels, menus, modals" },
  { token: "--inverse", cls: "bg-inverse", use: "Tooltips, toasts, the GitHub button" },
  { token: "--scrim", cls: "bg-scrim", use: "Behind modals" },
  { token: "--wash-base", cls: "bg-wash-base", use: "Under the wash" },
];
const TEXT: Item[] = [
  { token: "--text", cls: "text-foreground", use: "Body text and titles" },
  { token: "--muted", cls: "text-muted-foreground", use: "Secondary text, default icons" },
  { token: "--faint", cls: "text-faint", use: "Disabled; never text to read" },
  { token: "--cta-hover", cls: "text-primary-strong", use: "Links and every blue text" },
];
const ON_INVERSE: Item[] = [
  { token: "--on-inverse", cls: "text-on-inverse", use: "Text on the inverse surface" },
  { token: "--on-inverse-link", cls: "text-on-inverse-link", use: "Links on it" },
  { token: "--on-inverse-success", cls: "text-on-inverse-success", use: "A pass or a merge on it" },
  { token: "--on-inverse-danger", cls: "text-on-inverse-danger", use: "A failure on it" },
];
const EDGES: Item[] = [
  { token: "--border", cls: "border-border", use: "Dividers, row rules" },
  { token: "--border-card", cls: "border-border-card", use: "A white card on white" },
  { token: "--border-strong", cls: "border-border-strong", use: "Hovered cards, table header rule" },
  { token: "--border-control", cls: "border-border-control", use: "Outlined controls" },
  { token: "--border-control-hover", cls: "border-border-control-hover", use: "Their hover" },
];
const LAYERS: Item[] = [
  { token: "--hover", cls: "bg-hover", use: "Hover on rows, menu items, ghost buttons" },
  { token: "--field-bg", cls: "bg-field", use: "Filled fields, chips, skeletons" },
  { token: "--field-bg-hover", cls: "bg-field-hover", use: "A hovered field" },
  { token: "--pressed", cls: "bg-pressed", use: "Pressed, the current nav item" },
  { token: "--selected", cls: "bg-selected", use: "Selected rows and cards" },
  { token: "--selected-hover", cls: "bg-selected-hover", use: "A hovered selected row" },
];
const ACTION: Item[] = [
  { token: "--cta", cls: "bg-primary", use: "The one main action, checked controls" },
  { token: "--cta-hover", cls: "bg-primary-hover", use: "Its hover" },
  { token: "--cta-active", cls: "bg-primary-active", use: "Pressed" },
  { token: "--focus", cls: "bg-focus", use: "The focus outline" },
];
const BRAND: Item[] = [
  { token: "--brand-claude", cls: "bg-brand-claude", use: "Only the Connect Claude button" },
  { token: "--brand-claude-hover", cls: "bg-brand-claude-hover", use: "Its hover" },
];
const CATEGORICAL: Item[] = [
  { token: "--cat-1", cls: "bg-cat-1", use: "Blue" },
  { token: "--cat-2", cls: "bg-cat-2", use: "Orange" },
  { token: "--cat-3", cls: "bg-cat-3", use: "Aqua" },
  { token: "--cat-4", cls: "bg-cat-4", use: "Yellow" },
  { token: "--cat-5", cls: "bg-cat-5", use: "Magenta" },
  { token: "--cat-6", cls: "bg-cat-6", use: "Green" },
  { token: "--cat-7", cls: "bg-cat-7", use: "Violet" },
  { token: "--cat-8", cls: "bg-cat-8", use: "Red" },
];

const TONES = [
  { name: "Success", mean: "done or merged", mark: "bg-success", tint: "bg-success-tint", ink: "text-success-ink", say: "Merged", Icon: GitMerge },
  { name: "Warning", mean: "a person must act", mark: "bg-warning", tint: "bg-warning-tint", ink: "text-warning-ink", say: "A question for you", Icon: MessageCircleQuestionMark },
  { name: "Danger", mean: "stuck or failed", mark: "bg-danger", tint: "bg-danger-tint", ink: "text-danger-ink", say: "Stuck: not being picked up", Icon: CircleX },
] as const;

const AGENTS = [
  { key: "pm", name: "PM", coat: "bg-agent-pm", tint: "bg-agent-pm-tint", role: "plans the work, answers, hands it out" },
  { key: "developer", name: "Developer", coat: "bg-agent-developer", tint: "bg-agent-developer-tint", role: "writes the change, opens the pull request" },
  { key: "designer", name: "Designer", coat: "bg-agent-designer", tint: "bg-agent-designer-tint", role: "offers directions to pick from" },
  { key: "tester", name: "Tester", coat: "bg-agent-tester", tint: "bg-agent-tester-tint", role: "checks the change against the story" },
  { key: "debugger", name: "Debugger", coat: "bg-agent-debugger", tint: "bg-agent-debugger-tint", role: "picks up anything that failed" },
] as const;

const SCALES = [
  { name: "neutral", steps: [0, 25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] },
  { name: "blue", steps: [25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] },
  { name: "green", steps: [25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] },
  { name: "amber", steps: [25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] },
  { name: "red", steps: [25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] },
];

const TYPE = [
  { role: "Display", cls: "text-display", sample: "What should we build next?", use: "Welcome screens, the PM's greeting" },
  { role: "Metric", cls: "text-metric", sample: "1,284", use: "KPI values" },
  { role: "Title", cls: "text-title", sample: "Android: change the greeting", use: "Page titles, the story title" },
  { role: "Subtitle", cls: "text-subtitle", sample: "Pull request", use: "Modal titles, page sections" },
  { role: "Heading", cls: "text-heading", sample: "Decisions", use: "Card and panel titles" },
  { role: "Reading", cls: "text-reading", sample: "People RSVP and then forget about the event.", use: "Chat, story descriptions, docs" },
  { role: "Body", cls: "text-body", sample: "Remind me before an event starts", use: "The default: rows, menus, inputs" },
  { role: "Label", cls: "text-label", sample: "Create story", use: "Buttons, tabs, form labels" },
  { role: "Caption", cls: "text-caption", sample: "Updated 2h ago · hq-28", use: "Meta, badges, timestamps" },
] as const;

const SPACING = [
  { cls: "w-0.5", step: "0.5" },
  { cls: "w-1", step: "1" },
  { cls: "w-1.5", step: "1.5" },
  { cls: "w-2", step: "2" },
  { cls: "w-2.5", step: "2.5" },
  { cls: "w-3", step: "3" },
  { cls: "w-3.5", step: "3.5" },
  { cls: "w-4", step: "4" },
  { cls: "w-5", step: "5" },
  { cls: "w-6", step: "6" },
  { cls: "w-8", step: "8" },
  { cls: "w-10", step: "10" },
  { cls: "w-12", step: "12" },
  { cls: "w-16", step: "16" },
  { cls: "w-20", step: "20" },
  { cls: "w-24", step: "24" },
] as const;

const HEIGHTS = [
  { cls: "h-6", name: "xs", px: 24, use: "inside rows and cards" },
  { cls: "h-7", name: "sm", px: 28, use: "toolbars, filter chips" },
  { cls: "h-8", name: "md", px: 32, use: "the default control" },
  { cls: "h-10", name: "lg", px: 40, use: "first-use main action" },
  { cls: "h-11", name: "touch", px: 44, use: "the minimum on touch screens" },
] as const;

const RADII = [
  { cls: "rounded-sm", use: "checkboxes, tags" },
  { cls: "rounded-md", use: "menu items, tooltips" },
  { cls: "rounded-lg", use: "menus, popovers, fields" },
  { cls: "rounded-xl", use: "tiles, small cards" },
  { cls: "rounded-2xl", use: "boxes, code cards" },
  { cls: "rounded-card", use: "cards" },
  { cls: "rounded-sheet", use: "the content sheet's corner" },
  { cls: "rounded-agent", use: "agent avatars" },
  { cls: "rounded-full", use: "buttons, pills, people" },
] as const;

const ELEVATION = [
  { cls: "shadow-card", use: "a white card on white" },
  { cls: "shadow-floating", use: "menus, popovers, tooltips" },
  { cls: "shadow-modal", use: "modals, over the scrim" },
  { cls: "shadow-drag", use: "a card being dragged" },
  { cls: "shadow-focus", use: "a filled field's focus halo" },
] as const;

const Z = ["--z-sticky", "--z-shell", "--z-panel", "--z-popover", "--z-modal", "--z-modal-popover", "--z-toast", "--z-tooltip"];
const DURATIONS = [
  { v: "--duration-instant", use: "hover, press, colour" },
  { v: "--duration-fast", use: "fades, tooltips, exits" },
  { v: "--duration-base", use: "menus, toasts, list inserts" },
  { v: "--duration-slow", use: "modals, panels, folds" },
  { v: "--duration-playful", use: "agent moments only" },
  { v: "--duration-highlight", use: "a status's colours fading" },
];
const EASINGS = [
  { v: "--ease-out", use: "things entering" },
  { v: "--ease-in", use: "things leaving" },
  { v: "--ease-in-out", use: "moving across the screen" },
  { v: "--ease-plush", use: "agents only: it overshoots" },
  { v: "--ease-ambient", use: "the wash, breathing faces" },
];

const ICONS = [
  { Icon: Search, name: "Search" },
  { Icon: Plus, name: "Plus" },
  { Icon: Check, name: "Check" },
  { Icon: X, name: "X" },
  { Icon: ChevronDown, name: "ChevronDown" },
  { Icon: Ellipsis, name: "Ellipsis" },
  { Icon: CircleDashed, name: "CircleDashed" },
  { Icon: LoaderCircle, name: "LoaderCircle" },
  { Icon: Clock, name: "Clock" },
  { Icon: Eye, name: "Eye" },
  { Icon: GitPullRequest, name: "GitPullRequest" },
  { Icon: GitMerge, name: "GitMerge" },
  { Icon: CircleCheck, name: "CircleCheck" },
  { Icon: CircleSlash, name: "CircleSlash" },
  { Icon: CircleX, name: "CircleX" },
  { Icon: CircleExclamationPoint, name: "CircleExclamationPoint" },
  { Icon: MessageCircleQuestionMark, name: "MessageCircleQuestionMark" },
  { Icon: Activity, name: "Activity" },
  { Icon: Stamp, name: "Stamp" },
  { Icon: FileText, name: "FileText" },
  { Icon: MonitorPlay, name: "MonitorPlay" },
  { Icon: Paperclip, name: "Paperclip" },
  { Icon: BookmarkPlus, name: "BookmarkPlus" },
  { Icon: Copy, name: "Copy" },
  { Icon: Undo2, name: "Undo2" },
  { Icon: ArrowUpRight, name: "ArrowUpRight" },
];

/** A story's stage as §7.12 shows it. */
type Stage = {
  text: string;
  tone: "you" | "question" | "stuck" | "waiting" | "queued" | "agent" | "done";
  outcome?: "merged" | "cancelled";
  when?: string;
};

const STAGES: { stage: Stage; note: string }[] = [
  { stage: { text: "Ready for you to review", tone: "you" }, note: "a person's turn: amber" },
  { stage: { text: "A question for you", tone: "question" }, note: "a person's turn: amber" },
  { stage: { text: "Stuck: not being picked up", tone: "stuck" }, note: "stuck: red" },
  { stage: { text: "Waiting on Sam", tone: "waiting" }, note: "someone else's turn: neutral" },
  { stage: { text: "Queued", tone: "queued" }, note: "calm text" },
  { stage: { text: "Merged", tone: "done", outcome: "merged", when: "9d ago" }, note: "done: green ink" },
  { stage: { text: "Cancelled", tone: "done", outcome: "cancelled", when: "3d ago" }, note: "stopped on purpose" },
];

const SECTIONS = [
  ["colour", "Colour"],
  ["scales", "Scales"],
  ["type", "Type"],
  ["spacing", "Spacing"],
  ["shape", "Shape"],
  ["motion", "Motion"],
  ["icons", "Icons"],
  ["components", "Components"],
] as const;

// ---------- small parts ----------

const CAPTION = "text-caption text-muted-foreground";
const CODE = "font-mono text-caption text-foreground";

function Section({ id, title, intro, children }: { id: string; title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 border-t border-border pt-10">
      <h2 id={`${id}-title`} className="m-0 text-subtitle text-foreground">
        {title}
      </h2>
      <p className="m-0 mt-1 max-w-prose text-body text-muted-foreground">{intro}</p>
      <div className="mt-6 flex flex-col gap-10">{children}</div>
    </section>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="m-0 text-heading text-foreground">{title}</h3>
      {note && <p className={`m-0 mt-0.5 ${CAPTION}`}>{note}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

const GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

// ---------- the components, as DESIGN-SYSTEM.md §7 draws them ----------

/** §7.1: pills in text-label, a 16 px icon with a 6 px gap, 44 px tall on touch screens. */
const BUTTON =
  "inline-flex flex-none items-center justify-center gap-1.5 rounded-full text-label whitespace-nowrap select-none " +
  "transition-colors duration-(--duration-instant) not-disabled:active:translate-y-px disabled:cursor-default disabled:opacity-50 " +
  "pointer-coarse:h-11";
const BUTTON_SIZE = { sm: "h-7 px-3", md: "h-8 px-3.5", lg: "h-10 px-4" } as const;
const BUTTON_LOOK = {
  primary: "bg-primary text-white not-disabled:hover:bg-primary-hover not-disabled:active:bg-primary-active",
  secondary:
    "border border-border-control bg-card text-foreground not-disabled:hover:border-border-control-hover not-disabled:hover:bg-hover",
  ghost: "text-muted-foreground not-disabled:hover:bg-hover not-disabled:hover:text-foreground",
  danger: "bg-danger text-white not-disabled:hover:bg-danger-hover",
  github: "bg-inverse text-on-inverse not-disabled:hover:bg-inverse/85",
  claude: "bg-brand-claude text-white not-disabled:hover:bg-brand-claude-hover",
} as const;
const button = (look: keyof typeof BUTTON_LOOK, size: keyof typeof BUTTON_SIZE = "md") =>
  `${BUTTON} ${BUTTON_SIZE[size]} ${BUTTON_LOOK[look]}`;

/** §7.2: a 32 px circle in the ghost style with a 16 px icon; 44 px on touch screens. */
const ICON_BUTTON =
  "inline-flex size-8 flex-none items-center justify-center rounded-full text-muted-foreground transition-colors " +
  "duration-(--duration-instant) hover:bg-hover hover:text-foreground pointer-coarse:size-11";
/** §7.8: inverse, caption, rounded-md, 4 × 8 px padding, at most 260 px wide. */
const TOOLTIP = "max-w-65 rounded-md bg-inverse px-2 py-1 text-caption text-on-inverse";
/** §7.6: the card, its 32 px rows and the hairline between groups. A row takes its colour from where it's used: two
 *  text colours on one element are settled by the stylesheet's order, not the class order. */
const MENU = "w-56 rounded-lg bg-card p-1 shadow-floating";
const MENU_ROW = "flex h-8 items-center gap-2 rounded-md px-2 text-body";
const MENU_SEPARATOR = "my-1 h-px bg-border";
/** §7.3: filled; on focus it turns white with the blue halo. 16 px text on touch screens, so phones don't zoom. */
const FIELD =
  "block h-8 w-full rounded-lg bg-field px-3 text-body text-foreground transition-[background-color,box-shadow] " +
  "duration-(--duration-instant) hover:bg-field-hover focus:bg-card focus:shadow-focus focus:outline-none disabled:cursor-default " +
  "disabled:text-faint disabled:hover:bg-field pointer-coarse:h-11 pointer-coarse:text-reading";
/** §7.5: a 1.5 px edge, which §3.5 allows for choices; checked, a white dot on blue. */
const RADIO =
  "m-0 size-4 flex-none cursor-pointer appearance-none rounded-full bg-card ring-[1.5px] ring-faint ring-inset " +
  "transition-colors duration-(--duration-instant) checked:bg-primary checked:ring-0 " +
  "checked:[background-image:radial-gradient(circle,white_3px,transparent_3.5px)]";
const CHECKBOX = "m-0 size-4 flex-none cursor-pointer accent-primary";
/** A link inside a sentence (§7.1). */
const LINK = "font-medium text-primary-strong underline decoration-current/30 underline-offset-2 hover:decoration-current";
/** §7.13: a person is two initials, medium weight, on bg-pressed. */
const PERSON =
  "inline-flex size-8 flex-none items-center justify-center rounded-full bg-pressed text-caption font-medium text-foreground";
/** §6.8: a grey block while loading, pulsing. */
const SKELETON = `${styles.pulse} rounded-md bg-field`;

/** §7.12, decision 17: amber when a person must act, red when stuck, neutral while it waits on someone else. */
const CHIP: Partial<Record<Stage["tone"], string>> = {
  you: "bg-warning-tint text-warning-ink",
  question: "bg-warning-tint text-warning-ink",
  stuck: "bg-danger-tint text-danger-ink",
  waiting: "bg-field text-foreground",
};

/** A stage as the story list draws it: a chip when a person has to act, otherwise a quiet line. */
function StageLine({ stage }: { stage: Stage }) {
  const chip = CHIP[stage.tone];
  if (chip) {
    return (
      <span className={`inline-flex h-5 max-w-full items-center rounded-full px-2 text-caption font-medium ${chip}`}>
        <span className="truncate">{stage.text}</span>
      </span>
    );
  }
  if (stage.tone === "done") {
    const merged = stage.outcome === "merged";
    const Icon = merged ? GitMerge : CircleSlash;
    return (
      <span className="inline-flex max-w-full items-center gap-1.5 text-body text-muted-foreground">
        <Icon aria-hidden="true" size={14} strokeWidth={1.75} className={`flex-none ${merged ? "text-success" : ""}`} />
        <span className={`truncate ${merged ? "font-medium text-success-ink" : ""}`}>{stage.text}</span>
        {stage.when && <span className="flex-none tabular-nums">· {stage.when}</span>}
      </span>
    );
  }
  // An agent on it is a filled ink dot; waiting in the queue is an empty one (a 1.5 px edge, §3.5).
  return (
    <span className="inline-flex max-w-full items-center gap-2 text-body text-foreground">
      <span
        aria-hidden="true"
        className={`size-2 flex-none rounded-full ${stage.tone === "agent" ? "bg-foreground" : "border-[1.5px] border-muted-foreground"}`}
      />
      <span className="truncate">{stage.text}</span>
    </span>
  );
}

/** An agent's face, a render from public/images/bots/team/ (only drawn when the page found them, `faces`). */
function Face({ agent, size }: { agent: string; size: 28 | 56 }) {
  return (
    <img
      src={`/images/bots/team/${agent}-128.webp`}
      width={size}
      height={size}
      alt=""
      className={`object-contain ${size === 56 ? "size-14" : "size-7"}`}
    />
  );
}

const ICON_BUTTONS = [
  { Icon: Ellipsis, label: "More" },
  { Icon: Copy, label: "Copy link" },
  { Icon: Search, label: "Search (/)" },
  { Icon: X, label: "Close (Esc)" },
];

const MENU_ROWS = [
  { Icon: CircleDashed, label: "Planning" },
  { Icon: LoaderCircle, label: "Building" },
  { Icon: Eye, label: "In review" },
];

/** A colour drawn with its class; the value beside it is read from the page. */
function Swatch({ item, kind = "bg", dark = false }: { item: Item; kind?: "bg" | "text" | "border"; dark?: boolean }) {
  return (
    <div data-swatch className="flex items-center gap-3 rounded-xl border border-border bg-card p-2">
      {kind === "bg" && (
        <span className="relative size-12 flex-none overflow-hidden rounded-lg border border-border bg-card">
          <span data-probe="backgroundColor" className={`absolute inset-0 ${item.cls}`} />
        </span>
      )}
      {kind === "text" && (
        <span className={`flex size-12 flex-none items-center justify-center rounded-lg text-title ${dark ? "bg-inverse" : "bg-field"}`}>
          <span data-probe="color" className={item.cls}>
            Aa
          </span>
        </span>
      )}
      {kind === "border" && (
        <span className="flex size-12 flex-none items-center justify-center rounded-lg bg-card">
          <span data-probe="borderTopColor" className={`block size-9 rounded-md border-2 ${item.cls}`} />
        </span>
      )}
      <span className="min-w-0">
        <code className={`block truncate ${CODE}`}>{item.cls}</code>
        <span className={`block truncate ${CAPTION}`}>
          {item.token} · <span data-out />
        </span>
        <span className={`block truncate ${CAPTION}`}>{item.use}</span>
      </span>
    </div>
  );
}

// ---------- the page ----------

/** `faces`: whether the agents' renders are on this branch (the page checks when it's built). Without them, each coat's
 *  tint shows alone. */
export function DesignSystem({ faces }: { faces: boolean }) {
  useReadValues();
  const [played, setPlayed] = useState(false);

  return (
    <main id="main" className={`${styles.page} mx-auto w-full max-w-content px-4 pt-10 pb-24 md:px-8`}>
      <header className="max-w-reading">
        <p className={`m-0 ${CAPTION}`}>Version 0.4 · 16 Dec 2026</p>
        <h1 className="m-0 mt-1 text-title text-foreground">CraftHQ design system</h1>
        <p className="m-0 mt-2 text-reading text-muted-foreground">
          The colours, type and components CraftHQ uses. Every value on this page is read from what the browser draws with the
          tokens in <code className={CODE}>src/styles/globals.css</code>, so it always matches the code. The rules for using
          them are in{" "}
          <a href="https://github.com/himalay-glitch/craftHQbeta/blob/main/DESIGN-SYSTEM.md" className={LINK}>
            DESIGN-SYSTEM.md
          </a>
          .
        </p>
        <nav aria-label="Sections" className="mt-5 flex flex-wrap gap-2">
          {SECTIONS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex h-8 items-center rounded-full bg-field px-3.5 text-label text-foreground transition-colors duration-(--duration-instant) hover:bg-field-hover pointer-coarse:h-11"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      <div className="mt-10 flex flex-col gap-14">
        <Section id="colour" title="Colour" intro="What screens use: semantic tokens, each with one meaning. Blue is only for actions, selection and focus.">
          <Group title="Surfaces">
            <div className={GRID}>
              {SURFACES.map((i) => (
                <Swatch key={i.cls} item={i} />
              ))}
            </div>
          </Group>
          <Group title="Text">
            <div className={GRID}>
              {TEXT.map((i) => (
                <Swatch key={i.cls} item={i} kind="text" />
              ))}
              {ON_INVERSE.map((i) => (
                <Swatch key={i.cls} item={i} kind="text" dark />
              ))}
            </div>
          </Group>
          <Group title="Edges" note="1 px hairlines; outlined controls use the control edge.">
            <div className={GRID}>
              {EDGES.map((i) => (
                <Swatch key={i.cls} item={i} kind="border" />
              ))}
            </div>
          </Group>
          <Group title="State layers" note="Translucent, so they work on white, on the wash and on tints.">
            <div className={GRID}>
              {LAYERS.map((i) => (
                <Swatch key={i.cls} item={i} />
              ))}
            </div>
          </Group>
          <Group title="Action">
            <div className={GRID}>
              {ACTION.map((i) => (
                <Swatch key={i.cls} item={i} />
              ))}
            </div>
          </Group>
          <Group title="Status tones" note="Always an icon and words with the colour, never colour alone.">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {TONES.map((t) => (
                <div key={t.name} data-swatch className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center gap-2">
                    <span data-probe="backgroundColor" className={`size-3 flex-none rounded-full ${t.mark}`} />
                    <span className="text-heading text-foreground">{t.name}</span>
                    <span className={CAPTION}>{t.mean}</span>
                  </div>
                  <span className={`mt-3 inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-caption font-medium ${t.tint} ${t.ink}`}>
                    <t.Icon aria-hidden="true" size={12} strokeWidth={2} />
                    {t.say}
                  </span>
                  <p className={`m-0 mt-2 ${CAPTION}`}>
                    <code className={CODE}>{t.mark}</code> · <span data-out />
                  </p>
                  <p className={`m-0 ${CAPTION}`}>
                    <code className={CODE}>{t.tint}</code> with <code className={CODE}>{t.ink}</code>
                  </p>
                </div>
              ))}
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-center gap-2">
                  <LoaderCircle aria-hidden="true" size={12} strokeWidth={2.25} className="flex-none text-foreground motion-safe:animate-spin" />
                  <span className="text-heading text-foreground">Agent at work</span>
                </div>
                <p className="m-0 mt-3 text-body text-foreground">Developer is building</p>
                <p className={`m-0 mt-2 ${CAPTION}`}>Ink plus motion, never a colour.</p>
              </div>
            </div>
          </Group>
          <Group title="Agents" note="Each coat appears only behind that agent's face, never for text, a status or a chart.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {AGENTS.map((a) => (
                <div key={a.key} className="rounded-xl border border-border bg-card p-3">
                  <span className={`flex size-16 items-center justify-center overflow-hidden rounded-agent ${a.tint}`}>
                    {faces && <Face agent={a.key} size={56} />}
                  </span>
                  <p className="m-0 mt-2 text-heading text-foreground">{a.name}</p>
                  <p className={`m-0 ${CAPTION}`}>{a.role}</p>
                  <div className="mt-2 flex flex-col gap-1">
                    <span data-swatch className={`flex items-center gap-2 ${CAPTION}`}>
                      <span data-probe="backgroundColor" className={`size-3 flex-none rounded-full ${a.coat}`} />
                      <code className={CODE}>{a.coat}</code> <span data-out />
                    </span>
                    <span data-swatch className={`flex items-center gap-2 ${CAPTION}`}>
                      <span data-probe="backgroundColor" className={`size-3 flex-none rounded-full border border-border ${a.tint}`} />
                      <code className={CODE}>{a.tint}</code> <span data-out />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Group>
          <Group title="Categorical" note="Projects, labels and chart series, in this order.">
            <div className={GRID}>
              {CATEGORICAL.map((i) => (
                <Swatch key={i.cls} item={i} />
              ))}
            </div>
          </Group>
          <Group title="Brand" note="A provider's colour only on that provider's button.">
            <div className={GRID}>
              {BRAND.map((i) => (
                <Swatch key={i.cls} item={i} />
              ))}
            </div>
          </Group>
          <Group title="The wash and the Auto light" note="Behind white cards on the dashboard, story pages and Ask PM. Soft greys on Manual, blue and orange on Auto.">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {(
                [
                  ["Manual", "var(--wash-manual-cool)", "var(--wash-manual-warm)"],
                  ["Auto", "var(--wash-auto-cool)", "var(--wash-auto-warm)"],
                ] as const
              ).map(([name, cool, warm]) => (
                <div
                  key={name}
                  className="flex h-36 items-end rounded-card p-4"
                  style={{
                    background: `radial-gradient(60% 55% at 0% 0%, ${cool} 0%, transparent 70%), radial-gradient(55% 60% at 100% 100%, ${warm} 0%, transparent 72%), var(--wash-base)`,
                  }}
                >
                  <span className="rounded-lg bg-card px-3 py-2 text-body text-foreground">{name}</span>
                </div>
              ))}
              <div
                className="flex h-36 items-end rounded-card p-1"
                style={{ background: "conic-gradient(from 315deg in oklch, var(--auto-light-blue), var(--auto-light-orange), var(--auto-light-blue))" }}
              >
                <span className="flex h-full w-full items-end rounded-xl bg-card p-3 text-body text-foreground">The Auto light, at the screen's edge</span>
              </div>
            </div>
          </Group>
        </Section>

        <Section id="scales" title="Scales" intro="The primitives under the semantic tokens, from 25 to 950. Screens never use these directly.">
          {SCALES.map((s) => (
            <Group key={s.name} title={s.name.charAt(0).toUpperCase() + s.name.slice(1)}>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-13">
                {s.steps.map((n) => (
                  <div key={n} data-swatch className="min-w-0">
                    <span data-probe="backgroundColor" className="block h-12 rounded-lg border border-border" style={{ background: `var(--${s.name}-${n})` }} />
                    <span className={`mt-1 block ${CODE}`}>{n}</span>
                    <span className={`block truncate ${CAPTION}`} data-out />
                  </div>
                ))}
              </div>
            </Group>
          ))}
        </Section>

        <Section id="type" title="Type" intro="Inter, variable with optical sizing, self-hosted. Weights 400, 500 and 600 only. Nothing smaller than 12 px.">
          <div className="flex flex-col divide-y divide-border rounded-card border border-border bg-card">
            {TYPE.map((t) => (
              <div key={t.role} data-swatch className="grid grid-cols-1 gap-2 p-4 md:grid-cols-[200px_minmax(0,1fr)] md:gap-6">
                <div>
                  <p className="m-0 text-heading text-foreground">{t.role}</p>
                  <code className={`block ${CODE}`}>{t.cls}</code>
                  <span className={`block ${CAPTION}`} data-out />
                  <span className={`block ${CAPTION}`}>{t.use}</span>
                </div>
                <p data-probe="type" className={`m-0 min-w-0 text-foreground ${t.cls}`}>
                  {t.sample}
                </p>
              </div>
            ))}
            <div className="grid grid-cols-1 gap-2 p-4 md:grid-cols-[200px_minmax(0,1fr)] md:gap-6">
              <div>
                <p className="m-0 text-heading text-foreground">Mono</p>
                <code className={`block ${CODE}`}>font-mono</code>
                <span className={`block ${CAPTION}`}>IDs, branches, paths, code</span>
              </div>
              <p className="m-0 font-mono text-body text-foreground">hq-43 · shubham/design-system-v04 · src/styles/globals.css</p>
            </div>
          </div>
        </Section>

        <Section id="spacing" title="Spacing" intro="A 4 px base: Tailwind's steps, where 1 is 4 px. No sizes typed by hand.">
          <Group title="Steps">
            <div className="flex flex-col gap-2">
              {SPACING.map((s) => (
                <div key={s.cls} className="flex items-center gap-3">
                  <code className={`w-12 flex-none ${CODE}`}>{s.step}</code>
                  <span className={`h-3 flex-none rounded-sm bg-primary ${s.cls}`} />
                  <span className={CAPTION}>{Number(s.step) * 4} px</span>
                </div>
              ))}
            </div>
          </Group>
          <Group title="Control heights" note="Everything clickable is at least 44 × 44 px where the pointer is a finger.">
            <div className="flex flex-wrap items-end gap-3">
              {HEIGHTS.map((h) => (
                <div key={h.cls} className="flex flex-col items-start gap-1">
                  <span className={`flex w-28 items-center justify-center rounded-lg bg-field text-caption text-foreground ${h.cls}`}>{h.px} px</span>
                  <code className={CODE}>
                    {h.name} · {h.cls}
                  </code>
                  <span className={CAPTION}>{h.use}</span>
                </div>
              ))}
            </div>
          </Group>
        </Section>

        <Section id="shape" title="Shape" intro="Radius, elevation and layers. No drop shadows: depth is a surface, a hairline ring and the scrim.">
          <Group title="Radius">
            <div className={GRID}>
              {RADII.map((r) => (
                <div key={r.cls} data-swatch className="flex items-center gap-3 rounded-xl border border-border bg-card p-2">
                  <span data-probe="borderTopLeftRadius" className={`size-12 flex-none bg-selected ${r.cls}`} />
                  <span className="min-w-0">
                    <code className={`block ${CODE}`}>{r.cls}</code>
                    <span className={`block ${CAPTION}`} data-out />
                    <span className={`block truncate ${CAPTION}`}>{r.use}</span>
                  </span>
                </div>
              ))}
            </div>
          </Group>
          <Group title="Elevation" note="Rings, not shadows. A white card on the wash has no ring at all.">
            <div className="grid grid-cols-1 gap-4 rounded-card bg-wash-base p-4 sm:grid-cols-2 lg:grid-cols-5">
              {ELEVATION.map((e) => (
                <div key={e.cls} data-swatch className={`rounded-xl bg-card p-3 ${e.cls}`}>
                  <span data-probe="boxShadow" className={`invisible block size-0 ${e.cls}`} />
                  <code className={`block ${CODE}`}>{e.cls}</code>
                  <span className={`block ${CAPTION}`}>{e.use}</span>
                  <span className={`mt-1 block truncate ${CAPTION}`} data-out />
                </div>
              ))}
            </div>
          </Group>
          <Group title="Layers" note="Classes read them: z-(--z-modal). Never other numbers.">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Z.map((z) => (
                <div key={z} className="rounded-lg bg-field px-3 py-2">
                  <code className={`block ${CODE}`}>{z}</code>
                  <span className={CAPTION} data-var={z} />
                </div>
              ))}
            </div>
          </Group>
        </Section>

        <Section id="motion" title="Motion" intro="Quick, and it never overshoots, except agents. Every animation has a reduced-motion version.">
          <div>
            <button type="button" onClick={() => setPlayed((p) => !p)} className={button("secondary")}>
              {played ? "Play back" : "Play"}
            </button>
          </div>
          <Group title="Durations">
            <div className="flex flex-col gap-3">
              {DURATIONS.map((d) => (
                <div key={d.v} className="grid grid-cols-1 gap-1 sm:grid-cols-[240px_minmax(0,1fr)] sm:items-center sm:gap-4">
                  <span>
                    <code className={CODE}>{d.v}</code> <span className={CAPTION} data-var={d.v} /> <span className={CAPTION}>· {d.use}</span>
                  </span>
                  <span className="relative block h-6 rounded-full bg-field">
                    <span
                      className={`absolute inset-y-1 right-5 left-1 transition-transform motion-reduce:transition-none ${played ? "translate-x-full" : ""}`}
                      style={{ transitionDuration: `var(${d.v})`, transitionTimingFunction: "var(--ease-out)" }}
                    >
                      <span className="block size-4 rounded-full bg-primary" />
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </Group>
          <Group title="Easings" note="Shown over 600 ms so the curve is visible.">
            <div className="flex flex-col gap-3">
              {EASINGS.map((e) => (
                <div key={e.v} className="grid grid-cols-1 gap-1 sm:grid-cols-[240px_minmax(0,1fr)] sm:items-center sm:gap-4">
                  <span>
                    <code className={CODE}>{e.v}</code> <span className={CAPTION}>· {e.use}</span>
                  </span>
                  <span className="relative block h-6 rounded-full bg-field">
                    <span
                      className={`absolute inset-y-1 right-5 left-1 transition-transform motion-reduce:transition-none ${played ? "translate-x-full" : ""}`}
                      style={{ transitionDuration: "var(--duration-highlight)", transitionTimingFunction: `var(${e.v})` }}
                    >
                      <span className="block size-4 rounded-full bg-foreground" />
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </Group>
        </Section>

        <Section id="icons" title="Icons" intro="Lucide, 16 px with a 1.75 stroke, in the muted ink unless they carry a tone. Decorative icons are hidden from screen readers.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {ICONS.map(({ Icon, name }) => (
              <div key={name} className="flex items-center gap-2 rounded-lg bg-field px-3 py-2">
                <Icon aria-hidden="true" size={16} strokeWidth={1.75} className="flex-none text-muted-foreground" />
                <code className={`truncate ${CODE}`}>{name}</code>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="components"
          title="Components"
          intro="Each component as DESIGN-SYSTEM.md §7 draws it, from the tokens alone. Buttons and fields are live; the menu and the tooltip are drawn open. Once the shared components exist in src/components/ui/ (§15, decision 5), this section shows those instead."
        >
          <Group title="Buttons" note="Pills, 32 px by default. One primary per view. Secondary is white with a control edge.">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={button("primary")}>
                <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
                New story
              </button>
              <button type="button" className={button("secondary")}>
                Move to Planning
              </button>
              <button type="button" className={button("ghost")}>
                Keep it as it is
              </button>
              <button type="button" className={button("danger")}>
                Disconnect
              </button>
              <button type="button" className={button("github")}>
                Continue with GitHub
              </button>
              <button type="button" className={button("claude")}>
                Connect Claude
              </button>
              <button type="button" disabled className={button("primary")}>
                Disabled
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={button("secondary", "sm")}>
                Small, 28 px
              </button>
              <button type="button" className={button("secondary", "md")}>
                Medium, 32 px
              </button>
              <button type="button" className={button("secondary", "lg")}>
                Large, 40 px
              </button>
            </div>
          </Group>
          <Group
            title="Icon buttons and tooltips"
            note="A 32 px circle, always with a label. The tooltip opens after 500 ms on hover and at once on keyboard focus; screens build it with Tip."
          >
            <div className="flex flex-wrap items-start gap-10">
              <div className="flex items-center gap-2">
                {ICON_BUTTONS.map(({ Icon, label }) => (
                  <button key={label} type="button" aria-label={label} className={ICON_BUTTON}>
                    <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
                  </button>
                ))}
              </div>
              <figure className="m-0 flex flex-col items-center gap-1.5">
                <span aria-hidden="true" className={`${ICON_BUTTON} bg-hover text-foreground`}>
                  <Copy size={16} strokeWidth={1.75} />
                </span>
                <span className={TOOLTIP}>Copy link</span>
                <figcaption className={`mt-1 ${CAPTION}`}>Drawn open</figcaption>
              </figure>
            </div>
          </Group>
          <Group title="Menu" note="32 px rows on a card with the floating ring, 4 px below its trigger. Destructive items go last.">
            <figure className="m-0 w-fit max-w-full rounded-card bg-wash-base p-4">
              <span aria-hidden="true" className={`${button("secondary")} pointer-events-none`}>
                Status
                <ChevronDown size={16} strokeWidth={1.75} />
              </span>
              <div className={`mt-1 ${MENU}`}>
                <p className="m-0 px-2 pt-1.5 pb-1 text-caption text-muted-foreground">Move to</p>
                {MENU_ROWS.map(({ Icon, label }, i) => (
                  <div key={label} className={`${MENU_ROW} text-foreground ${i === 1 ? "bg-hover" : ""}`}>
                    <Icon aria-hidden="true" size={16} strokeWidth={1.75} className="text-muted-foreground" />
                    {label}
                  </div>
                ))}
                <div className={MENU_SEPARATOR} />
                <div className={`${MENU_ROW} text-danger-ink`}>
                  <CircleSlash aria-hidden="true" size={16} strokeWidth={1.75} />
                  Cancel story
                </div>
              </div>
              <figcaption className={`mt-2 ${CAPTION}`}>Drawn open; the second row shows the highlight, bg-hover.</figcaption>
            </figure>
          </Group>
          <Group title="Fields and choices" note="Filled fields; on focus they turn white with the blue halo.">
            <div className="grid max-w-form grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-label text-foreground">Story title</span>
                <input className={FIELD} placeholder="What should change?" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-label text-foreground">Disabled</span>
                <input className={FIELD} disabled value="hq-43" readOnly />
              </label>
              <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                <legend className="mb-1.5 text-label text-foreground">Radio</legend>
                <label className="flex items-center gap-2 text-body text-foreground">
                  <input type="radio" name="ds-radio" defaultChecked className={RADIO} />
                  Each project's own level
                </label>
                <label className="flex items-center gap-2 text-body text-foreground">
                  <input type="radio" name="ds-radio" className={RADIO} />
                  At most Level 1
                </label>
              </fieldset>
              <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                <legend className="mb-1.5 text-label text-foreground">Checkbox</legend>
                <label className="flex items-center gap-2 text-body text-foreground">
                  <input type="checkbox" defaultChecked className={CHECKBOX} />
                  Bring tickets in
                </label>
                <label className="flex items-center gap-2 text-body text-foreground">
                  <input type="checkbox" className={CHECKBOX} />
                  Sync every hour
                </label>
              </fieldset>
            </div>
          </Group>
          <Group title="Status" note="Chips only when a person has to act; the agents' own stages are calm text.">
            <div className="flex flex-col gap-2">
              {STAGES.map(({ stage, note }) => (
                <div key={stage.text} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="w-60 max-w-full">
                    <StageLine stage={stage} />
                  </span>
                  <span className={CAPTION}>{note}</span>
                </div>
              ))}
            </div>
          </Group>
          <Group
            title="Avatars"
            note="An agent is its face on its coat's tint; a person is two initials on bg-pressed. A facepile overlaps by 4 px with a 2 px card ring."
          >
            <div className="flex flex-wrap items-center gap-4">
              {AGENTS.map((a) => (
                <span key={a.key} className="flex items-center gap-2">
                  <span className={`flex size-8 items-center justify-center overflow-hidden rounded-agent ${a.tint}`}>
                    {faces && <Face agent={a.key} size={28} />}
                  </span>
                  <span className="text-body text-foreground">{a.name}</span>
                </span>
              ))}
              <span className={PERSON}>JP</span>
              <span role="img" aria-label="Three people and 2 more" className="flex items-center">
                {["JP", "MS", "DT", "+2"].map((i) => (
                  <span key={i} aria-hidden="true" className={`${PERSON} -ml-1 ring-2 ring-card first:ml-0`}>
                    {i}
                  </span>
                ))}
              </span>
            </div>
          </Group>
          <Group title="Cards" note="White cards on the wash have no edge; on white they get the hairline.">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-card bg-wash-base p-4">
                <div className="rounded-card bg-card p-4">
                  <p className="m-0 text-heading text-foreground">On the wash</p>
                  <p className="m-0 mt-1 text-body text-muted-foreground">No ring: the surface is enough.</p>
                </div>
              </div>
              <div className="rounded-card bg-card p-4 shadow-card">
                <p className="m-0 text-heading text-foreground">On white</p>
                <p className="m-0 mt-1 text-body text-muted-foreground">The hairline ring, never a drop shadow.</p>
              </div>
            </div>
          </Group>
          <Group title="Toast, progress, skeleton and keys">
            <div className="flex flex-col gap-4">
              <div className="flex w-fit max-w-full items-center gap-4 rounded-lg bg-inverse px-4 py-3 text-body text-on-inverse">
                <CircleCheck aria-hidden="true" size={16} strokeWidth={1.75} className="flex-none text-on-inverse-success" />
                Moved to Planning
                <button type="button" className="rounded-sm font-medium text-on-inverse-link underline-offset-2 hover:underline">
                  Undo
                </button>
              </div>
              <div className="max-w-form">
                <div className="flex justify-between text-caption text-muted-foreground">
                  <span>Building</span>
                  <span className="tabular-nums">About 4 min left</span>
                </div>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-field">
                  <span className="block h-full w-2/3 rounded-full bg-primary" />
                </span>
              </div>
              <div className="flex max-w-form flex-col gap-2">
                <span className={`h-4 w-3/4 ${SKELETON}`} />
                <span className={`h-4 w-1/2 ${SKELETON}`} />
              </div>
              <p className="m-0 flex flex-wrap items-center gap-1.5 text-body text-muted-foreground">
                Press
                <kbd className="inline-flex h-5 items-center rounded-sm bg-field px-1.5 font-mono text-caption text-foreground">/</kbd>
                to search, and
                <kbd className="inline-flex h-5 items-center rounded-sm bg-field px-1.5 font-mono text-caption text-foreground">Esc</kbd>
                to close.
              </p>
            </div>
          </Group>
          <Group title="Links and tabs">
            <div className="flex flex-col gap-4">
              <p className="m-0 text-body text-foreground">
                Links inside sentences are underlined, like{" "}
                <a href="#components" className={LINK}>
                  how statuses work
                </a>
                .
              </p>
              <div role="tablist" aria-label="Example tabs" className="flex gap-6 border-b border-border">
                {["List", "Board", "Activity"].map((t, i) => (
                  <span
                    key={t}
                    role="tab"
                    aria-selected={i === 0}
                    className={`-mb-px inline-flex h-10 items-center border-b-2 text-label ${i === 0 ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"}`}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </Group>
        </Section>
      </div>
    </main>
  );
}
