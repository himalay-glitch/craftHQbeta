import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ChevronRight,
  CircleExclamationPoint,
  CircleQuestionMark,
  CircleX,
  ClipboardList,
  ImagePlus,
  Paperclip,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import type { NeedKind, StoryStatus } from "@/types/dashboard";
import type { Segment } from "@/types/stories";
import { BotAvatar } from "@/components/ask/BotAvatar";
import { TEAM } from "@/components/ask/team";
import ask from "@/components/ask/ask.module.css";
import { PersonAvatar } from "@/components/dashboard/PersonAvatar";
import { isStalled, robotOf, type RobotRun } from "./estimate";
import type { StoryBrief } from "./StoryDetails";
import type { Turn } from "./StatusPicker";

// The PM's welcome at the top of a story's chat (Shubham, 30 Nov, with five chat landing pages as references: "the agent
// greets you … a big text … onboarding text … related to the story, and after that the chat continues"). Two kinds:
// - StoryWelcome: a story nothing has happened on yet. Its chat was nearly empty (one grey line, the story, "Nothing has
//   been planned yet"), so the PM opens it with three first steps, and the message box stays under it. The first note,
//   step or move hands over to the chat.
// - StoryVisitWelcome: the first time a person opens a story that already has a conversation (he chose "on every story",
//   once per person per story). The PM says what the story is and what it needs from you, in your turn's amber, with one
//   button to it, then hands over to the chat.
// DESIGN.md: a first-use moment, the one place a work page gets a brand surface's warmth (§1.3, §6.7): a 96 px robot
// render, a big title, one sentence, one main action (40 px, §3.3). Hairline rings, no shadows. The title is Ask PM's
// greeting size, 34 px from 640 px (Shubham, 30 Nov: "make the big text bigger like Ask PM"), 28 px on phones so a long
// story title doesn't run to five lines. §3.2 says Display 24 px: until DESIGN.md says otherwise in its own pull
// request, this is a known difference on the demo branch. StoryPage decides when either shows; this only draws them.

const EASE_OUT = [0.2, 0, 0, 1] as const;
const TITLE = "m-0 mt-1 text-[28px] leading-9 font-semibold tracking-[-0.025em] text-balance text-[var(--tx)] sm:text-[34px] sm:leading-10";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cta)]";
/** The main action of a first-use moment: 40 px (DESIGN.md §3.3), CraftHQ blue. */
const BTN_MAIN = `inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--cta)] px-5 text-sm font-medium whitespace-nowrap text-white transition-colors duration-[120ms] hover:bg-[var(--cta-h)] active:translate-y-px ${FOCUS}`;
const BTN_QUIET = `inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-[var(--tx2)] transition-colors duration-[120ms] hover:bg-black/5 hover:text-[var(--tx)] ${FOCUS}`;
const FRAME = "mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-6 text-center sm:px-6 sm:py-10";

const partOfDay = (hour: number) => (hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening");
const letter = (i: number) => String.fromCharCode(65 + i);

type Part = { initial: { opacity: number; y?: number }; animate: { opacity: number; y: number; transition: object } };

/** Each part rises in after the one before it, once (DESIGN.md §3.7: quick, no overshoot); under reduced motion it only
 *  fades. */
function useParts() {
  const reduce = useReducedMotion();
  return (i: number): Part => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0, transition: { duration: reduce ? 0.15 : 0.32, delay: reduce ? 0 : 0.04 + i * 0.06, ease: EASE_OUT } },
  });
}

/** The PM, as Ask PM shows it (its render over a soft glow, floating), then the greeting. */
function Hello({ viewerFirst, part }: { viewerFirst: string; part: (i: number) => Part }) {
  // Read once, when the welcome opens: the greeting doesn't change while you look at it.
  const [hour] = useState(() => new Date().getHours());
  return (
    <>
      <motion.div {...part(0)} className={`relative ${ask.bob}`}>
        <span
          aria-hidden="true"
          className="absolute inset-[-40%] rounded-full blur-2xl"
          style={{ background: `radial-gradient(circle, ${TEAM.pm.tint} 0%, rgb(253 226 212 / 0.6) 45%, transparent 70%)` }}
        />
        <BotAvatar id="pm" size={96} bare animate className="overflow-visible!" />
      </motion.div>
      <motion.p {...part(1)} className="m-0 mt-5 text-base text-[var(--tx2)]">
        Good {partOfDay(hour)}, {viewerFirst}
      </motion.p>
    </>
  );
}

/** The story's own words, as its first message has them; nothing for a story that is only its title. */
function wordsOf(brief: StoryBrief) {
  if (brief.why || brief.detail) return [brief.why, brief.detail].filter(Boolean).join(" ");
  if (brief.ask) return brief.ask.map((s: Segment) => (typeof s === "string" ? s : s.type === "person" ? s.name : s.type === "story" ? `hq-${s.id}` : "PM")).join("");
  return "";
}

/** "Read the story ›", the story card's way in. */
const ReadIt = ({ className }: { className: string }) => (
  <span className={`ml-auto flex-none items-center gap-0.5 font-medium text-[var(--tx)] ${className}`}>
    Read the story
    <ChevronRight aria-hidden="true" size={14} strokeWidth={1.75} />
  </span>
);

/** The story itself, in the grey of its first message. Opens Story details. Not there for a story that is only its title:
 *  the header (and the visit's headline) already say it. */
function StoryQuote({ brief, mine, part, className, onOpen }: { brief: StoryBrief; mine: boolean; part: Part; className: string; onOpen: () => void }) {
  const words = wordsOf(brief);
  const ownerFirst = brief.owner?.split(" ")[0];
  const writer = mine ? "You" : (brief.writtenBy ?? ownerFirst ?? "Someone");
  const imported = brief.source?.startsWith("Imported") ? brief.source : undefined;
  const files = brief.files?.length ?? 0;
  if (!words) return null;
  return (
    <motion.button
      {...part}
      type="button"
      onClick={onOpen}
      className={`block w-full rounded-[18px] bg-field px-4 pt-3 pb-3.5 text-left transition-colors duration-[120ms] hover:bg-black/[0.07] ${FOCUS} ${className}`}
    >
      <span className="flex items-center gap-2 text-xs text-[var(--tx2)]">
        {brief.ownerInitials && <PersonAvatar initials={brief.ownerInitials} />}
        <span className="min-w-0 truncate">
          <span className="font-medium text-[var(--tx)]">{writer}</span> wrote it
          {brief.writtenAt ? ` · ${brief.writtenAt}` : ""}
          {imported ? ` · ${imported}` : ""}
        </span>
        {/* Phones: under the words instead, so who wrote it keeps the line. */}
        <ReadIt className="hidden sm:inline-flex" />
      </span>
      <span className="mt-1.5 line-clamp-2 text-sm text-pretty text-[var(--tx)] sm:line-clamp-3">{words}</span>
      {/* Under the words: the files, if any, and on phones the way into the story. */}
      <span className={`mt-2 flex items-center gap-3 text-xs text-[var(--tx2)] ${files > 0 ? "" : "sm:hidden"}`}>
        {files > 0 && (
          <span className="inline-flex items-center gap-1">
            <Paperclip aria-hidden="true" size={12} strokeWidth={2} />
            {files === 1 ? "1 file" : `${files} files`}
          </span>
        )}
        <ReadIt className="inline-flex sm:hidden" />
      </span>
    </motion.button>
  );
}

// A story nothing has happened on.

type StepKey = "plan" | "screens" | "details";

const STEPS: { key: StepKey; icon: LucideIcon; title: string; text: string; recommended?: boolean }[] = [
  { key: "plan", icon: ClipboardList, title: "Write the plan", text: "Asker turns the story into steps for you to approve", recommended: true },
  { key: "screens", icon: ImagePlus, title: "Add screens", text: "Designs or screenshots for Builder to match" },
  { key: "details", icon: PencilLine, title: "Add details", text: "Who it’s for, and what done looks like" },
];

interface StoryWelcomeProps {
  brief: StoryBrief;
  /** The person looking: "Josh". */
  viewerFirst: string;
  /** The person looking wrote it. */
  mine: boolean;
  onStep: (step: StepKey) => void;
  onReadStory: () => void;
}

export function StoryWelcome({ brief, viewerFirst, mine, onStep, onReadStory }: StoryWelcomeProps) {
  const part = useParts();
  const ownerFirst = brief.owner?.split(" ")[0];
  const whose = mine ? "your story" : ownerFirst ? `${ownerFirst}’s story` : "this story";

  return (
    <div className={FRAME}>
      <Hello viewerFirst={viewerFirst} part={part} />
      <motion.h2 {...part(2)} className={TITLE}>
        Ready to plan this story?
      </motion.h2>
      <motion.p {...part(3)} className="m-0 mt-2 max-w-md text-sm text-pretty text-[var(--tx2)]">
        I’m the PM, and I’ve read {whose}. A plan comes first. You approve it, then Builder builds it and Checker checks it.
      </motion.p>

      <StoryQuote part={part(4)} brief={brief} mine={mine} onOpen={onReadStory} className="mt-5 sm:mt-7" />

      {/* The first steps. Writing the plan is the usual one, so it says so, as a decision's recommended option does. */}
      <motion.ul {...part(5)} aria-label="First steps" className="m-0 mt-3 grid w-full list-none grid-cols-1 gap-2 p-0 sm:grid-cols-3">
        {STEPS.map((s) => {
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex">
              <button
                type="button"
                onClick={() => onStep(s.key)}
                className={`flex w-full items-center gap-3 rounded-[18px] bg-white p-3.5 text-left ring-1 ring-black/[0.08] transition-colors duration-[120ms] hover:bg-hover sm:flex-col sm:items-start sm:gap-4 sm:p-4 ${FOCUS}`}
              >
                <span className="flex flex-none items-center justify-between sm:self-stretch">
                  <Icon aria-hidden="true" size={18} strokeWidth={1.75} className="text-[var(--tx2)]" />
                  {s.recommended && (
                    <span className="hidden h-5 items-center rounded-full bg-field px-2 text-xs font-medium text-[var(--tx)] sm:inline-flex">Recommended</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--tx)]">
                    {s.title}
                    {/* Phones: the tag sits beside the name, as the row has no top line. */}
                    {s.recommended && <span className="inline-flex h-5 items-center rounded-full bg-field px-2 text-xs font-medium sm:hidden">Recommended</span>}
                  </span>
                  <span className="mt-0.5 block text-xs text-pretty text-[var(--tx2)]">{s.text}</span>
                </span>
              </button>
            </li>
          );
        })}
      </motion.ul>
    </div>
  );
}

export type { StepKey as WelcomeStep };

// The first visit to a story with a conversation.

/** What waits on the person looking, as the page's decision card has it (StoryPage's `ask`). */
interface Waiting {
  label: string;
  title: string;
  meta?: string;
  tone?: "stuck";
}

interface StoryVisitWelcomeProps {
  brief: StoryBrief;
  viewerFirst: string;
  mine: boolean;
  status: StoryStatus;
  need?: NeedKind;
  /** Whose turn it is, as the Status box has it. */
  turn: Turn;
  robotRun?: RobotRun;
  merged: boolean;
  /** In review: the checks' line ("All 214 checks passed"), whether its pull request is open, and who merges ("Deepak",
   *  or "you"). DESIGN.md §2.2: the evidence comes with the ask. */
  checks?: string;
  prOpen?: boolean;
  merger?: string;
  /** The PM's open question, when one waits on you, and how many are open. */
  question?: { text: string; count: number; fallback?: { option: number; by: string } };
  /** The decision waiting on you otherwise (approve the plan, review the work, a stopped build). */
  waiting?: Waiting | null;
  /** Into the chat: at the latest (the main button), or at its first line. */
  onOpen: (where: "latest" | "start") => void;
  onReadStory: () => void;
}

/** Where a story is when nothing waits on you, after its title. */
const WHERE: Record<StoryStatus, string> = {
  new: "is new",
  planning: "is in planning",
  approved: "is next for Builder",
  in_progress: "is being built",
  in_review: "is built and checked",
  pull_request: "is waiting to be merged",
  done: "is done",
  cancelled: "was cancelled",
};

type Said = { phrase: string; line: string; card?: { icon: LucideIcon; label: string; title: string; meta?: string; stuck?: boolean }; main: string; quiet: string };

/** The PM's words for the story as it is: after the title, one sentence, what waits on you, and the two ways in. */
function sayFor(p: StoryVisitWelcomeProps): Said {
  if (p.question) {
    const many = p.question.count > 1;
    const fb = p.question.fallback;
    return {
      phrase: many ? `needs ${p.question.count} answers` : "needs one answer",
      line: `I’ve read it. Before I write the plan, ${many ? "a few choices are" : "one choice is"} yours.`,
      card: {
        icon: CircleQuestionMark,
        label: many ? `Needs your answers · 1 of ${p.question.count}` : "Needs your answer",
        title: p.question.text,
        meta: fb ? `If nobody answers by ${fb.by}, ${letter(fb.option)} goes ahead.` : undefined,
      },
      main: "Answer it",
      quiet: "Read the chat first",
    };
  }
  if (p.waiting) {
    const w = p.waiting;
    const stuck = w.tone === "stuck";
    const card = { icon: stuck ? CircleX : CircleExclamationPoint, label: w.label, title: w.title, meta: w.meta, stuck };
    const quiet = "Read the chat first";
    if (stuck) return { phrase: "has stopped", line: "It can’t go on by itself. Here’s what stopped it.", card, main: "See what happened", quiet };
    if (p.need === "review") {
      const merges = !p.merger ? "it’s merged on GitHub" : p.merger === "you" ? "you merge it on GitHub" : `${p.merger} merges it on GitHub`;
      return {
        phrase: "is ready for your review",
        line: "Builder built it and Checker checked it against the story.",
        card: {
          ...card,
          title: p.checks ? `${p.checks} · verified by Checker` : card.title,
          meta: `Try the preview. When it’s right, ${p.prOpen ? "update" : "create"} the pull request, and ${merges}.`,
        },
        main: "Review it",
        quiet,
      };
    }
    if (p.need === "planning") return { phrase: "has a plan for your OK", line: "I’ve read it, and Asker wrote the plan: what will change, and how.", card, main: "Review the plan", quiet };
    if (p.need === "triage") return { phrase: "needs your call", line: "It came in without a plan, so nothing has started yet.", card, main: "Decide on it", quiet };
    return { phrase: "needs you", line: "It’s waiting on you before it can move on.", card, main: "See what’s needed", quiet };
  }
  // Nothing waits on you: where it is, in a sentence, and the story itself under it.
  const quiet = "Read from the start";
  const robot = robotOf(p.robotRun?.phase);
  if (p.status === "done") return { phrase: p.merged ? "is merged into main" : WHERE.done, line: "It’s finished. Everything that happened is in the chat.", main: "Open the chat", quiet };
  if (p.status === "cancelled") return { phrase: WHERE.cancelled, line: "Nobody is working on it. The chat keeps what happened.", main: "Open the chat", quiet };
  if (isStalled(p.status, p.turn.kind === "stuck", p.robotRun, 0))
    return { phrase: "has gone quiet", line: `${robot} hasn’t reported anything for a while. You can restart the build under Status.`, main: "Open the chat", quiet };
  if (p.robotRun?.queued) return { phrase: WHERE.approved, line: "It’s approved. Builder picks it up next, and I’ll ask here if anything needs you.", main: "Open the chat", quiet };
  if (p.turn.kind === "working") return { phrase: `is with ${robot}`, line: `${robot} is working on it. I’ll ask here when something needs you.`, main: "Open the chat", quiet };
  if (p.turn.kind === "other" && p.turn.name)
    return {
      phrase: p.status === "pull_request" ? `is with ${p.turn.name} to merge` : `is with ${p.turn.name}`,
      line: `${p.turn.name} has it now. You can follow along here, and I’ll ask if anything needs you.`,
      main: "Open the chat",
      quiet,
    };
  return { phrase: WHERE[p.status], line: "I’ll ask here when something needs you.", main: "Open the chat", quiet };
}

export function StoryVisitWelcome(props: StoryVisitWelcomeProps) {
  const { brief, viewerFirst, mine, onOpen, onReadStory } = props;
  const part = useParts();
  const said = sayFor(props);
  const card = said.card;
  const Icon = card?.icon;

  return (
    <div className={FRAME}>
      <Hello viewerFirst={viewerFirst} part={part} />
      <motion.h2 {...part(2)} className={TITLE}>
        {brief.title} {said.phrase}
      </motion.h2>
      <motion.p {...part(3)} className="m-0 mt-2 max-w-md text-sm text-pretty text-[var(--tx2)]">
        {said.line}
      </motion.p>

      {/* What waits on you, in your turn's amber (red when it stopped), as the status pill and the Status box say it.
          Words only: the buttons under it are the way in. With nothing waiting, the story itself. */}
      {card && Icon ? (
        <motion.div {...part(4)} className={`mt-6 w-full rounded-[18px] px-4 pt-3 pb-3.5 text-left ${card.stuck ? "bg-danger-tint" : "bg-warning-tint"}`}>
          <p className={`m-0 flex items-center gap-1.5 text-xs font-medium ${card.stuck ? "text-danger-ink" : "text-warning-ink"}`}>
            <Icon aria-hidden="true" size={14} strokeWidth={2} className="flex-none" />
            {card.label}
          </p>
          <p className="m-0 mt-1 text-base font-semibold text-pretty text-[var(--tx)]">{card.title}</p>
          {card.meta && <p className="m-0 mt-1 line-clamp-2 text-xs text-pretty text-[var(--tx2)]">{card.meta}</p>}
        </motion.div>
      ) : (
        <StoryQuote part={part(4)} brief={brief} mine={mine} onOpen={onReadStory} className="mt-6" />
      )}

      <motion.div {...part(5)} className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => onOpen("latest")} className={BTN_MAIN}>
          {said.main}
        </button>
        <button type="button" onClick={() => onOpen("start")} className={BTN_QUIET}>
          {said.quiet}
        </button>
      </motion.div>
    </div>
  );
}

// Who has seen which story, in this browser (the demo has one person per browser).

const SEEN = "crafthq:stories-welcomed";

/** The person in this browser has opened the story before (its welcome was shown and they went in). */
export function storySeen(id: number) {
  try {
    return (JSON.parse(window.localStorage.getItem(SEEN) ?? "[]") as number[]).includes(id);
  } catch {
    return true; // Storage blocked: no welcome, rather than one on every visit.
  }
}

/** The welcome was shown in this browser session: the page tour doesn't follow it (the welcome did the introducing). */
const NOW = (id: number) => `crafthq:story-welcomed-now:${id}`;
export function welcomedThisSession(id: number) {
  try {
    return window.sessionStorage.getItem(NOW(id)) === "1";
  } catch {
    return false;
  }
}
export function markWelcomedThisSession(id: number) {
  try {
    window.sessionStorage.setItem(NOW(id), "1");
  } catch {
    // Storage blocked: the tour may follow next time, nothing else.
  }
}

export function markStorySeen(id: number) {
  try {
    const seen = JSON.parse(window.localStorage.getItem(SEEN) ?? "[]") as number[];
    if (!seen.includes(id)) window.localStorage.setItem(SEEN, JSON.stringify([...seen, id]));
  } catch {
    // Storage blocked: it shows again next time, nothing else.
  }
}
