import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, CircleCheck, ClipboardList, Clock, Eye, GitPullRequest, Hammer, RotateCcw, type LucideIcon } from "lucide-react";
import type { NeedKind, StoryStatus as Status } from "@/types/dashboard";
import { BTN_PRIMARY, TAP } from "./controls";
import { Tip } from "./Tip";
import { useNow } from "./clock";
import { SmoothHeight } from "./Collapse";
import { BUILD_MINUTES, isStalled, minutesLeft, quietFor, robotOf, roughly, type RobotRun } from "./estimate";
import { LIVE_WORDS } from "./LiveLine";
import { PanelSection } from "./PanelSection";
import { PHASE_LABEL } from "./phases";
import { StatusScene, type SceneKey } from "./StatusScene";
import { COLUMNS, type ColumnKey, type MoveOption, type StatusMove } from "./stage";

// The Status box: a panel that draws where the story is (its scene, the stage in big type, who has it, the time left),
// a strip of the five stages under it, and one quiet line of the stages it can be moved to (Shubham, 30 Nov: "minimise
// the statuses"; he chose this over two rows of chips). His rules from 27 Nov still hold: the names are visible and look
// clickable, nothing on the page changes on hover (a tooltip says what a move does), and one click moves the story,
// with the toast saying what happened and offering Undo (DESIGN.md §9.2), never a second question and never a dropdown.
// A status is an instruction; a note is a conversation.

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "just now", "4 min ago", "1 h 5 min ago". */
function ago(minutes: number) {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${Math.floor(minutes)} min ago`;
  const m = Math.floor(minutes % 60);
  return `${Math.floor(minutes / 60)} h${m ? ` ${m} min` : ""} ago`;
}

/** A build's phases in order, for where on its stage a stalled run stopped. */
const BUILD_ORDER = ["plan", "implement", "ui-check", "review", "verify"];

/** Whose turn it is, said in the box. */
export type Turn = { kind: "you" | "other" | "working" | "stuck" | "none"; name?: string };

/** The tag for your turn, by what's waiting on you: "Your review", "Your OK". */
const YOUR: Partial<Record<NeedKind, string>> = {
  review: "Your review",
  planning: "Your OK",
  decision: "Your answers",
  triage: "Your call",
  next: "Your next step",
};

/** Who has the story now, for the colour of the panel at the top of the box (DESIGN.md §2.7: a robot's hue means that
 *  robot; a tone means a state). */
export type Owner = "asker" | "builder" | "checker" | "you" | "person" | "success" | "danger" | "neutral";
// A status change fades instead of snapping (Shubham, 30 Nov: "dont make the jerk, make it smooth also the colour").
// The panel's tint and everything drawn in its colour fade over 600 ms, as DESIGN.md §3.7 has a status change's
// highlight fade; the words fade through (out quickly, in a beat later); the box glides to its new height.
const INK_FADE = "transition-colors duration-(--duration-highlight) ease-in-out motion-reduce:transition-none";
const EASE_OUT = [0.2, 0, 0, 1] as const;
const EASE_IN = [0.4, 0, 1, 1] as const;

export const OWNER: Record<Owner, { tile: string; ink: string; dot: string }> = {
  // An agent at work is ink plus motion, never a colour (DESIGN-SYSTEM.md §3.1, §7.12, decision 17). What's drawn on a
  // tint (the scene, the stages' track, the clock, a badge's icon) takes the tone's ink shade, not its mark: marks are
  // for card and background, and on their tints amber-600 and green-600 measured 2.86:1 and 2.95:1 in light, under the
  // 3:1 graphics need (WCAG 1.4.11); the inks reach 6.4:1 in light and are lighter still in dark (16 Dec).
  asker: { tile: "bg-field", ink: "text-foreground", dot: "bg-foreground" },
  builder: { tile: "bg-field", ink: "text-foreground", dot: "bg-foreground" },
  checker: { tile: "bg-field", ink: "text-foreground", dot: "bg-foreground" },
  you: { tile: "bg-warning-tint", ink: "text-warning-ink", dot: "bg-warning" },
  person: { tile: "bg-field", ink: "text-foreground", dot: "bg-foreground" },
  success: { tile: "bg-success-tint", ink: "text-success-ink", dot: "bg-success" },
  danger: { tile: "bg-danger-tint", ink: "text-danger-ink", dot: "bg-danger-ink" },
  neutral: { tile: "bg-field", ink: "text-muted-foreground", dot: "bg-muted-foreground" },
};

/** What the panel shows for where the story is: its scene, whose colour, and who has it in a few words. */
export function nowOf(status: Status, need: NeedKind | undefined, turn: Turn, run: RobotRun | undefined, merged: boolean, tag: string | undefined): { scene: SceneKey; owner: Owner; who?: string } {
  if (status === "cancelled") return { scene: "cancelled", owner: "neutral" };
  if (turn.kind === "stuck") return { scene: "stuck", owner: "danger", who: "Stopped" };
  // Finished: the line under the name already says how ("Merged into main").
  if (status === "done") return merged ? { scene: "merged", owner: "success" } : { scene: "done", owner: "neutral" };
  if (run?.queued || status === "approved") return { scene: "queued", owner: "builder", who: "Builder picks it up next" };
  if (status === "in_progress") {
    // The build's phases, each drawn as what it is (the phase names: LIVE_WORDS).
    switch (run?.phase) {
      case "plan":
        return { scene: "writing", owner: "asker", who: "Asker is on it" };
      case "ui-check":
        return { scene: "screens", owner: "builder", who: "Builder is on it" };
      case "review":
        return { scene: "selfReview", owner: "builder", who: "Builder is on it" };
      case "verify":
        return { scene: "verifying", owner: "checker", who: "Checker is on it" };
      default:
        return { scene: "coding", owner: "builder", who: "Builder is on it" };
    }
  }
  if (status === "new" || status === "planning") {
    if (turn.kind === "working") return { scene: "writing", owner: "asker", who: "Asker is on it" };
    const asked = need === "decision";
    if (turn.kind === "you") return { scene: asked ? "question" : "planReady", owner: "you", who: tag };
    if (turn.kind === "other") return { scene: asked ? "question" : "planReady", owner: "person", who: tag };
    return { scene: "empty", owner: "neutral", who: tag };
  }
  // Built work: the robots updating it (bringing in main, creating the pull request), or waiting on a person.
  if (turn.kind === "working") return { scene: "pr", owner: "builder", who: "The robots are on it" };
  if (status === "in_review") return { scene: "review", owner: turn.kind === "you" ? "you" : turn.kind === "other" ? "person" : "neutral", who: tag ?? "Checked" };
  return { scene: "pr", owner: "person", who: tag };
}

/** What it takes to move on when it's your turn: the end of "Your turn: …". */
const TO_DO: Partial<Record<NeedKind, string>> = {
  planning: "approve the plan",
  review: "try the preview",
  triage: "plan it or cancel it",
  next: "pick the next step",
};
/** The same when it's a teammate's turn: the end of "Waiting for Skye …". */
const THEY_DO: Partial<Record<NeedKind, string>> = {
  decision: "to answer",
  planning: "to approve the plan",
  review: "to review it",
  triage: "to decide",
};

/**
 * The small line at the top of the panel: who has the story and what they're doing, in one line (Shubham, 1 Dec: the
 * grey line under the stage said it again, "In progress · Builder is making the change", and the box should be minimal
 * and very intuitive). A robot's phase in the chat's own words (LIVE_WORDS); your turn says what to do; a teammate's
 * says who. It wraps rather than being cut short.
 */
function lineOf(status: Status, need: NeedKind | undefined, turn: Turn, run: RobotRun | undefined, detail: string | undefined, merger: string, questions: number, todo?: string): string | undefined {
  if (status === "cancelled") return "Nothing more will happen";
  if (turn.kind === "stuck") return "Stopped";
  // How it ended: "Merged into main", "Closed, not merged", "Nothing to merge".
  if (status === "done") return detail;
  if (run?.queued || status === "approved") return "Builder picks it up next";
  if (status === "in_progress") return run?.phase ? LIVE_WORDS[run.phase] : "Builder is building it";
  if (turn.kind === "working") return status === "new" || status === "planning" ? "Asker is writing the plan" : (detail ?? "The robots are on it");
  if (turn.kind === "you") {
    if (todo) return `Your turn: ${todo}`;
    if (need === "decision") return `Your turn: answer ${questions > 1 ? `${questions} questions` : "the question"}`;
    if (!need && status === "pull_request") return "Your turn: merge it on GitHub";
    return `Your turn: ${(need && TO_DO[need]) ?? "take a look"}`;
  }
  if (turn.kind === "other" && turn.name) {
    const then = need ? THEY_DO[need] : status === "pull_request" ? "to merge" : undefined;
    return `Waiting for ${turn.name}${then ? ` ${then}` : ""}`;
  }
  if (status === "in_review") return "Built and checked";
  if (status === "pull_request") return merger === "You" ? "Your turn: merge it on GitHub" : `Waiting for ${merger} to merge`;
  if (status === "new") return "Not planned yet";
  return detail;
}

/** A chip: one of the five stages, or Cancelled, the other way a story ends. */
type Spot = ColumnKey | "cancel";

/** The chip each move a person can make belongs to. In review has none: the robots move a story there. */
const SPOT: Record<StatusMove, Spot> = { planning: "planning", approved: "building", pull_request: "pr", done: "done", close: "done", cancelled: "cancel" };

/** What a move does, in the words of the statuses guide (/docs): a Move to name's tooltip, and Restart's. */
function moveSays(m: MoveOption, from: Status, merger: string): string {
  switch (m.move) {
    case "planning":
      return from === "new" ? "The agent writes a plan first. Nothing is built." : "The plan is rewritten from your notes. Nothing is built.";
    case "approved":
      return `${
        from === "new" || from === "planning"
          ? "Builder builds it, then Checker checks it."
          : from === "in_review" || from === "pull_request"
            ? "Builder changes it, then Checker checks it again."
            : "A new build from the story as it is now."
      } Takes ${roughly(BUILD_MINUTES)}.`;
    case "pull_request":
      return /^Update/.test(m.label) ? `The open pull request gets this build, and ${merger} merges it on GitHub.` : `${merger} checks it and merges it on GitHub. Robots never merge.`;
    case "done":
      return "Accepts the work. There’s nothing to merge.";
    case "close":
      return "Closes the pull request on GitHub without merging it.";
    case "cancelled":
      return "Not going to happen. Stops any work still waiting to start.";
  }
}

interface StatusPickerProps {
  status: Status;
  need?: NeedKind;
  turn: Turn;
  /** What your turn is for, when it isn't the need's usual step (a conflict with main found on Create pull request):
   *  the end of "Your turn: …", in the same words as the card in the chat. */
  todo?: string;
  /** What's under way right now: "PR #259 · Ready to merge", "Builder is making the change". */
  detail?: string;
  /** The robots' run under way, or the queue: for a rough idea of how long they still need. */
  robotRun?: RobotRun;
  /** The dot's colour class, as the badge's. */
  dot: string;
  moves: MoveOption[];
  /** The agent's suggestion: the decision card's main button. */
  suggested?: StatusMove;
  /** That button's words, so the chat and this side say the same thing ("Try again", "Create pull request"). */
  suggestedLabel?: string;
  /** Why nothing can be changed right now. */
  locked?: string;
  /** Questions still waiting for an answer, for "answer 2 questions". */
  questions?: number;
  /** The person who merges, by first name ("Deepak", or "you"). */
  merger: string;
  /** Runs a move; the reason comes back when it was refused (a teammate changed the story first). */
  onMove: (move: StatusMove) => string | undefined;
  /** From 1024 px: a white box of its own that folds, named Status. In the Status tab the tab already says it. */
  boxed?: boolean;
}

export function StatusPicker({ status, need, turn, todo, detail, robotRun, dot, moves, suggested, suggestedLabel, locked, questions = 0, merger, onMove, boxed }: StatusPickerProps) {
  const [refused, setRefused] = useState<string | null>(null);
  const reduce = Boolean(useReducedMotion());
  // Words fade through: the old ones are gone before the new ones start, so the two never sit on top of each other.
  const fadeIn = { opacity: 1, transition: { duration: reduce ? 0.12 : 0.24, delay: reduce ? 0 : 0.1, ease: EASE_OUT } };
  const fadeOut = { opacity: 0, transition: { duration: reduce ? 0.08 : 0.1, ease: EASE_IN } };
  // Ticks while a robot works, so the estimate counts down.
  const clock = useNow(Boolean(robotRun?.phase));
  // How long the robot has said nothing (20 Nov notes: a story read "Working" an hour after its last activity, and
  // nobody knew it had failed). Known only when the run says when it last did something; after STALL_MINUTES of
  // nothing it has stalled, and the box says so, in amber, with a way to start it again.
  const heardAgo = quietFor(robotRun, clock);
  const stalled = isStalled(status, turn.kind === "stuck", robotRun, clock);
  const restart = stalled && !locked ? moves.find((m) => m.move === "approved") : undefined;
  const at = COLUMNS.findIndex((c) => c.statuses.includes(status));
  const cancelled = status === "cancelled";
  const suggestion = suggested ? moves.find((m) => m.move === suggested) : undefined;
  const stageName = cancelled ? "Cancelled" : COLUMNS[at]?.label;
  // Where it is, in words, under the track: "Step 3 of 5 · Next: Pull request".
  const nextStage = COLUMNS[at + 1]?.label;
  const stepWords = `Step ${at + 1} of ${COLUMNS.length}${nextStage ? ` · Next: ${nextStage}` : ""}`;

  // Whose turn, in words.
  const tag =
    turn.kind === "you"
      ? { text: (need && YOUR[need]) ?? "Waiting on you" }
      : turn.kind === "stuck"
        ? { text: "Stopped" }
        : turn.kind === "other" && turn.name
          ? { text: `With ${turn.name}` }
          : turn.kind === "working"
            ? { text: "Working" }
            : null;

  // One click moves the story; the toast says what happened, with Undo.
  const run = (move: StatusMove) => setRefused(onMove(move) ?? null);

  // Stalled, what it was doing when it went quiet, rather than words that say it's still doing it.
  // A second line only when something's wrong (Shubham, 1 Dec): why it stopped, or what a stalled run was doing when it
  // went quiet. Otherwise the top line says it all.
  const words = stalled && robotRun?.phase ? `Last step: ${PHASE_LABEL[robotRun.phase].toLowerCase()}` : turn.kind === "stuck" ? detail : undefined;
  // A rough idea of how long the robots still need (Shubham, 27 Nov: "an estimate time to complete the task … to just
  // give an idea to the user"). Only their work: nothing while it waits on a person. It goes where whose turn goes:
  // while the robots work, the time is the news.
  const left = robotRun && !cancelled && turn.kind !== "stuck" && !stalled ? minutesLeft(status, robotRun, clock) : undefined;
  // Before the plan is approved, the build says how long it takes, so an approval comes with an idea of the wait.
  const buildAhead = status === "new" || status === "planning";
  // The panel at the top: what's happening, drawn, in the colour of whoever has the story.
  const base = nowOf(status, need, turn, robotRun, dot.includes("16a34a"), tag?.text);
  // Stalled: the robot's own scene, held still, in amber, since it now needs someone.
  const now = stalled ? { ...base, owner: "you" as Owner, who: `${robotOf(robotRun?.phase)} stalled` } : base;
  const look = OWNER[now.owner];
  // The top line: who has it and what they're doing; a stalled run keeps its own ("Builder stalled").
  const line = stalled ? now.who : lineOf(status, need, turn, robotRun, detail, merger, questions, todo);
  // The moves you can make by hand, all but Cancel (it's in ⋯); none while a robot holds the story. Next steps first, in
  // order, then the ways back, nearest first.
  const stageOf = (m: MoveOption) => COLUMNS.findIndex((c) => c.key === SPOT[m.move]);
  // A move that keeps the story in its stage (New to Planning writes the plan; a new build while building).
  const sameStage = (m: MoveOption) => m.move !== "close" && SPOT[m.move] === COLUMNS[at]?.key;
  // A stalled run's restart has its own button, so it isn't in the line twice.
  const movable = (locked ? [] : moves.filter((m) => m.move !== "cancelled" && m.move !== restart?.move)).sort((a, b) => {
    const [x, y] = [stageOf(a), stageOf(b)];
    return x > at === y > at ? (x > at ? x - y : y - x) : x > at ? -1 : 1;
  });
  // How far the robots' estimate has got on the stage they're on, for its part of the strip (always enough to see).
  // The line's order: the stages first, then what it can do without leaving this one.
  const ordered = [...movable.filter((m) => !sameStage(m)), ...movable.filter(sameStage)];
  // Stalled, the strip stops where the run went quiet.
  const fraction = stalled
    ? Math.max(0.15, (BUILD_ORDER.indexOf(robotRun?.phase ?? "") + 0.5) / BUILD_ORDER.length)
    : left === undefined
      ? undefined
      : status === "in_progress"
        ? Math.min(1, Math.max(0.15, 1 - left / BUILD_MINUTES))
        : status === "approved"
          ? 0.1
          : undefined;

  return (
    <PanelSection id="status" title="Status" boxed={boxed} titleHidden>
      <SmoothHeight className="relative flex flex-col">
      {/* What's happening now, drawn (Shubham, 30 Nov: each card should look like what it holds, and each status should
          show what exactly is going on). The stage in big type, who has it, what's under way, and the time the robots
          still need as plain words beside a clock (as a dark pill it "looks like a button"; Shubham, 30 Nov). Beside
          them a scene of it, as large as the box allows and the same distance from the edge as the words, so it sits
          with them and not against the side. All of it in the colour of whose move it is: ink while an agent works,
          amber when it's your turn, green once merged, red when it stopped (decision 17). Where the story is never rests
          on that colour: the track under it shows each stage by its icon, and a line says the step and what's next
          (Shubham, 16 Dec: "where am I", the same in light and dark). */}
      {/* Laid out as one block (Shubham, 1 Dec: the small line came first and wrapped, so the stage sat in the middle and
          the drawing looked hung up high): the stage first, top left, with what's happening right under it and no dot
          (the panel's colour already says whose turn it is); the drawing beside them, its top on the stage's line; the
          time and the strip across the panel under both. 16 px all round, 12 px between the parts. */}
      <div className={`overflow-hidden rounded-2xl p-4 ${look.tile} ${INK_FADE} ${boxed ? "mt-3" : ""}`}>
        <div className="flex items-start gap-3">
          <div className="relative min-w-0 flex-1">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={`${stageName}|${line ?? ""}|${words ?? ""}`} initial={{ opacity: 0 }} animate={fadeIn} exit={fadeOut}>
                <p className="m-0 text-xl leading-7 font-semibold text-foreground">{stageName}</p>
                {line && <p className="m-0 mt-1 text-xs font-medium text-pretty text-foreground">{line}</p>}
                {words && <p className="m-0 mt-1 text-xs text-pretty text-muted-foreground">{words}</p>}
              </motion.div>
            </AnimatePresence>
          </div>
          <StatusScene scene={now.scene} still={stalled} className={`w-26 flex-none xl:w-31 ${look.ink} ${INK_FADE}`} />
        </div>
        {/* Under both, across the panel, so a longer line never runs into the scene. */}
        {(left !== undefined || buildAhead || heardAgo !== undefined) && (
          <p className="m-0 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-foreground tabular-nums">
            {left !== undefined && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Clock aria-hidden="true" size={13} strokeWidth={1.75} className={`flex-none ${look.ink} ${INK_FADE}`} />
                {cap(roughly(left))} left
              </span>
            )}
            {/* When the robot last did anything, so a run that went quiet can't pass for one at work. */}
            {heardAgo !== undefined && (
              <span className={`inline-flex items-center gap-1 whitespace-nowrap ${stalled ? "text-warning-ink" : ""}`}>
                <Activity aria-hidden="true" size={13} strokeWidth={1.75} className={`flex-none ${look.ink} ${INK_FADE}`} />
                Last update {ago(heardAgo)}
              </span>
            )}
            {buildAhead && (
              <Tip label={`Once approved, building takes ${roughly(BUILD_MINUTES)}`}>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock aria-hidden="true" size={13} strokeWidth={1.75} className={`flex-none ${look.ink} ${INK_FADE}`} />
                  Build takes {roughly(BUILD_MINUTES)}
                </span>
              </Tip>
            )}
          </p>
        )}
        <Progress at={at} cancelled={cancelled} fraction={fraction} hereTone={now.owner === "neutral" ? "text-foreground" : ""} className={`${look.ink} ${INK_FADE}`} />
        {/* The same in words, for anyone the icons don't speak to (and for screen readers: the track is hidden from
            them). It fades through like the stage's name when the story moves. Not for a cancelled story. */}
        {!cancelled && (
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.p key={stepWords} className="m-0 mt-2 text-xs text-muted-foreground" initial={{ opacity: 0 }} animate={fadeIn} exit={fadeOut}>
              {stepWords}
            </motion.p>
          </AnimatePresence>
        )}
      </div>

      {/* A stalled run, started again in one click (20 Nov notes: "one-click Resume"). A new build from the story as it
          is now, as after a stopped one; the toast says so and offers Undo. */}
      {restart && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <Tip label={`${restart.label}: ${moveSays(restart, status, merger)}`}>
            <button type="button" onClick={() => run(restart.move)} className={BTN_PRIMARY}>
              <RotateCcw aria-hidden="true" size={14} strokeWidth={1.75} />
              Restart the build
            </button>
          </Tip>
          <span className="text-xs text-muted-foreground">Starts over from the story as it is now</span>
        </div>
      )}

      {/* For screen readers, the stages in order and where the story is (the strip above is drawn). */}
      <ol aria-label="Stages" className="sr-only">
        {COLUMNS.map((c, i) => (
          <li key={c.key} aria-current={i === at && !cancelled ? "step" : undefined}>
            {c.label}
            {i === at && !cancelled ? ", now" : !cancelled && (i < at || status === "done") ? ", done" : ""}
          </li>
        ))}
        {cancelled && <li aria-current="step">Cancelled, now</li>}
      </ol>

      {/* Changing the status by hand (Shubham, 30 Nov: "minimise the statuses"; he chose a strip and one line over two
          rows of chips): the stages the story can move to, by name, one quiet line. One click moves it, and the toast
          says what happened, with Undo; a name's tooltip says what the move does. Cancel is in the story's ⋯ menu. The
          agent's suggestion is the blue one, unless the chat's decision already offers it. */}
      <AnimatePresence mode="popLayout" initial={false}>
      {movable.length > 0 && (
        <motion.p
          key={`${movable.map((m) => m.move).join(",")}|${suggestion?.move ?? ""}`}
          initial={{ opacity: 0 }}
          animate={fadeIn}
          exit={fadeOut}
          className="m-0 mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 px-0.5 text-sm"
        >
          {/* The stages it can go to, then, after "or", what it can do without leaving this stage ("start a new
              build"), so the line never says "Move to … Move to Planning". */}
          {ordered.some((m) => !sameStage(m)) && <span className="text-xs text-muted-foreground">Move to</span>}
          {ordered.map((m, i) => {
            const suggestedHere = m.move === suggestion?.move;
            const action = sameStage(m);
            const joiner = i === 0 ? null : action && !sameStage(ordered[i - 1]) ? "or" : "·";
            return (
              // The joiner rides with the name after it, so a line that wraps never ends on a lone "·" (narrow cards,
              // and tablets, where each name is a 44 px tap target).
              <span key={m.move} className="inline-flex items-baseline gap-x-1.5 whitespace-nowrap">
                {joiner && (
                  <span aria-hidden={joiner === "·" ? true : undefined} className={joiner === "or" ? "text-xs text-muted-foreground" : "text-muted-foreground"}>
                    {joiner}
                  </span>
                )}
                <Tip
                  label={
                    <span className="block">
                      <span className="block font-medium">{suggestedHere && suggestedLabel ? suggestedLabel : m.label}</span>
                      <span className="block opacity-80">{moveSays(m, status, merger)}</span>
                    </span>
                  }
                >
                  <button
                    type="button"
                    data-spot={SPOT[m.move]}
                    onClick={() => run(m.move)}
                    className={`rounded-sm font-medium underline decoration-1 underline-offset-[3px] transition-colors duration-(--duration-instant) hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-11 ${TAP} ${
                      suggestedHere ? "text-primary-strong decoration-primary-strong/40" : "text-foreground decoration-border-control-hover"
                    }`}
                  >
                    {action ? actionName(m, i === 0) : targetName(m)}
                    <span className="sr-only">
                      : {m.label}
                      {suggestedHere ? ", suggested" : ""}
                    </span>
                  </button>
                </Tip>
              </span>
            );
          })}
        </motion.p>
      )}
      </AnimatePresence>

      <AnimatePresence mode="popLayout" initial={false}>
        {(refused || locked) && (
          <motion.p
            key={refused ?? locked}
            initial={{ opacity: 0 }}
            animate={fadeIn}
            exit={fadeOut}
            role={refused ? "alert" : undefined}
            className="m-0 mt-3 rounded-xl bg-field px-3 py-2 text-xs text-pretty text-muted-foreground"
          >
            {refused ?? locked}
          </motion.p>
        )}
      </AnimatePresence>
      </SmoothHeight>
    </PanelSection>
  );
}

/**
 * How far along the story is, as one strip of its five stages: the ones behind it filled, the one it's on in full (or
 * as far as the robots' estimate has got while they work), the ones ahead faint. Hairlines, with one small dot where the
 * story is (Shubham, 30 Nov: the 6 px bars "look very bulky"): the same weight as the lines in the scene beside it. In
 * the panel's colour; each stage names itself on hover.
 *
 * Above each part, its stage's icon (Shubham, 16 Dec: "where am I", and how it looks in dark), so where the story is
 * reads by shape and place, not by colour (WCAG 1.4.1): the one it's on in the panel's colour with a heavier line, the
 * ones done muted, the ones ahead faint. The same lucide shapes as StageIcon. Drawn only: the step in words is under it.
 * `hereTone`: the stage it's on when the panel's own colour is the muted grey of a neutral box (not planned, done
 * without a merge), which would match the stages done: ink instead, so where the story is always stands out.
 */
const STAGE_ICON: Record<ColumnKey, LucideIcon> = { planning: ClipboardList, building: Hammer, review: Eye, pr: GitPullRequest, done: CircleCheck };

function Progress({ at, cancelled, fraction, hereTone, className }: { at: number; cancelled: boolean; fraction?: number; hereTone: string; className: string }) {
  const last = COLUMNS.length - 1;
  return (
    <span aria-hidden="true" className={`mt-3 flex gap-1 ${className}`}>
      {COLUMNS.map((c, i) => {
        const fill = cancelled ? 0 : i < at ? 1 : i === at ? (fraction ?? 1) : 0;
        const here = !cancelled && i === at;
        const Icon = STAGE_ICON[c.key];
        return (
          <Tip key={c.key} label={c.label}>
            <span className="flex flex-1 flex-col items-center gap-1.5">
              <Icon
                size={16}
                strokeWidth={here ? 2.25 : 1.75}
                className={`flex-none transition-colors duration-(--duration-highlight) ease-in-out motion-reduce:transition-none ${here ? hereTone : !cancelled && i < at ? "text-muted-foreground" : "text-faint"}`}
              />
              <span className="relative h-0.5 w-full rounded-full bg-current/20">
                {/* Moved and stretched with transforms, so the line and its dot glide (DESIGN.md §3.7). */}
                <span
                  className={`absolute inset-0 origin-left rounded-full bg-current transition-[transform,opacity] duration-(--duration-highlight) ease-out motion-reduce:transition-none ${i < at ? "opacity-55" : ""}`}
                  style={{ transform: `scaleX(${fill})` }}
                />
                {here && i < last && (
                  <span className="absolute inset-0 transition-transform duration-(--duration-highlight) ease-out motion-reduce:transition-none" style={{ transform: `translateX(${fill * 100}%)` }}>
                    <span className="absolute top-1/2 left-0 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" />
                  </span>
                )}
              </span>
            </span>
          </Tip>
        );
      })}
    </span>
  );
}

/** A move by where it takes the story ("Pull request"); closing a pull request without merging says so. */
function targetName(m: MoveOption): string {
  if (m.move === "close") return "Done, not merged";
  return COLUMNS.find((c) => c.key === SPOT[m.move])?.label ?? m.label;
}

/** A move that stays in the stage, said as what it does, after "or": "start planning" (from New, the plan gets written),
 *  "start a new build". Capitalised when it's the first thing on the line. */
function actionName(m: MoveOption, first: boolean): string {
  const words = m.move === "planning" ? "Start planning" : m.label;
  return first ? words : words.charAt(0).toLowerCase() + words.slice(1);
}

