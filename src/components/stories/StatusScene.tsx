import { useId } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePausedMotion } from "./motion-pref";
import css from "./StatusScene.module.css";

// A small scene for the story's status, at the top of the Status box (Shubham, 30 Nov: "show the animation for each and
// every status, that shows what exactly we are doing"; later the same day: "more detailed and smooth"). Each status
// draws what is happening: a pencil writing the plan line by line, code typed word by word behind a caret, the screens
// framed and scanned one device at a time, the change read line by line with a tick as each passes, a magnifier going
// down the checklist, the pointer trying the preview, the branch merging. Line drawings in one colour, the colour of
// whoever has the story now (the robot's hue, or the tone of your turn), set by the parent with `text-*`.
//
// Motion (DESIGN.md §3.7): a scene only repeats while a robot is working on the story, as the working indicator does;
// everything else plays once as the story arrives and then holds still. Nothing snaps: a loop's page rises in and
// lifts away before it starts again, every move is eased, nothing overshoots (only robots bounce), and one scene
// cross-fades into the next when the status changes. The moves themselves are keyframes in StatusScene.module.css,
// all timed on the same loop so a scene's parts stay in step. "Pause animations" stops the repeating ones, reduced
// motion stops all of it: each scene then shows its finished picture.

export type SceneKey =
  | "empty"
  | "writing"
  | "question"
  | "planReady"
  | "queued"
  | "coding"
  | "screens"
  | "selfReview"
  | "verifying"
  | "review"
  | "pr"
  | "merged"
  | "done"
  | "stuck"
  | "cancelled";

const EASE = [0.2, 0, 0, 1] as const;
const LINE = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** The paper: every sheet, window, phone, pen, pointer, bubble and seal is the card's own colour, white in light and the
 *  card's night grey in dark, so a scene follows the theme and never glares (DESIGN-SYSTEM.md §3.1, Dark mode). */
const PAPER = "var(--card)";
/** A sheet, a window or a phone: paper, with a hairline of the scene's colour. */
const PANEL = { fill: PAPER, stroke: "currentColor", strokeOpacity: 0.28, strokeWidth: 1.5 } as const;
/** A tick on a filled seal, in the paper's colour, as if cut out of it: white on a dark seal in light, dark on a light
 *  seal in dark. */
const TICK = { fill: "none", stroke: PAPER, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A stroke. With `k`, the stylesheet's keyframes of that name draw it (the path is measured as 1 long). */
function Stroke({ d, k, w = 3.5, o = 0.5 }: { d: string; k?: string; w?: number; o?: number }) {
  return <path {...LINE} d={d} pathLength={1} strokeWidth={w} strokeOpacity={o} className={k ? css[k] : undefined} />;
}

// ---- Shared pictures ----

/** A page: the plan. */
function Sheet({ x, dashed = false }: { x: number; dashed?: boolean }) {
  return <rect x={x} y="10" width="56" height="68" rx="8" {...PANEL} strokeDasharray={dashed ? "4 4" : undefined} strokeOpacity={dashed ? 0.45 : 0.28} />;
}

/** The editor's window: its bar, a file's tab, and the line numbers down the side. */
function Editor() {
  return (
    <>
      <rect x="8" y="8" width="104" height="68" rx="8" {...PANEL} />
      <path {...LINE} d="M8 22h104" strokeOpacity={0.18} strokeWidth={1.5} />
      {[16, 22, 28].map((x) => (
        <circle key={x} cx={x} cy="15" r="2" fill="currentColor" fillOpacity={0.35} />
      ))}
      <rect x="38" y="11.5" width="24" height="7" rx="3.5" fill="currentColor" fillOpacity={0.12} />
      <path {...LINE} d="M21.5 27v45" strokeOpacity={0.1} strokeWidth={1} />
      {CODE.map(({ y }) => (
        <path key={y} {...LINE} d={`M14 ${y}h3`} strokeWidth={2} strokeOpacity={0.22} />
      ))}
    </>
  );
}

/** The change, as lines of code: each line a few words, some stronger than others, indented as code is. The same
 *  numbers time the typing in the stylesheet (codingS0 … codingS9, in this order). */
const CODE: { y: number; words: [number, number, number][] }[] = [
  { y: 33, words: [[27, 39, 0.9], [43, 61, 0.45]] },
  { y: 41, words: [[33, 45, 0.45], [49, 57, 0.9], [61, 77, 0.45]] },
  { y: 49, words: [[33, 51, 0.45], [55, 65, 0.7]] },
  { y: 57, words: [[39, 53, 0.9], [57, 85, 0.45]] },
  { y: 65, words: [[27, 31, 0.9]] },
];

/** Every word, in the order it's typed. */
const WORDS = CODE.flatMap(({ y, words }) => words.map(([x0, x1, o]) => ({ y, x0, x1, o })));

function CodeLines({ typed = false }: { typed?: boolean }) {
  return (
    <>
      {WORDS.map(({ y, x0, x1, o }, n) => (
        <Stroke key={`${y}:${x0}`} d={`M${x0} ${y}H${x1}`} k={typed ? `codingS${n}` : undefined} w={3.2} o={typed ? o : o * 0.8} />
      ))}
    </>
  );
}

/** The line being worked on, lit softly: it's moved from line to line by the stylesheet. */
function Band({ k }: { k: string }) {
  return <rect className={css[k]} x="23" y="-4.5" width="86" height="9" rx="3" fill="currentColor" fillOpacity={0.08} />;
}

/** Builder looking at the screens: the page, then the phone, each framed like a camera's viewfinder, scanned top to
 *  bottom, and marked once it's been seen. */
function Screens() {
  const id = useId();
  return (
    <>
      <defs>
        <clipPath id={`${id}a`}>
          <rect x="6" y="12" width="70" height="56" rx="7" />
        </clipPath>
        <clipPath id={`${id}b`}>
          <rect x="84" y="8" width="30" height="66" rx="7" />
        </clipPath>
      </defs>
      {/* The page at web size: its bar, a picture, a heading and two cards. */}
      <rect x="6" y="12" width="70" height="56" rx="7" {...PANEL} />
      <path {...LINE} d="M6 22h70" strokeOpacity={0.18} strokeWidth={1.5} />
      <rect x="13" y="28" width="30" height="17" rx="3" fill="currentColor" fillOpacity={0.14} />
      <path {...LINE} d="M49 31h20M49 38h13" strokeWidth={3} strokeOpacity={0.35} />
      <rect x="13" y="50" width="27" height="12" rx="3" fill="currentColor" fillOpacity={0.09} />
      <rect x="44" y="50" width="26" height="12" rx="3" fill="currentColor" fillOpacity={0.09} />
      <g clipPath={`url(#${id}a)`}>
        <g className={css.screensScanA}>
          <rect x="6" y="2" width="70" height="11" fill="currentColor" fillOpacity={0.1} />
          <rect x="6" y="13" width="70" height="2.2" fill="currentColor" fillOpacity={0.65} />
        </g>
      </g>
      {/* The same page at phone size. */}
      <rect x="84" y="8" width="30" height="66" rx="7" {...PANEL} />
      <path {...LINE} d="M96 13h6" strokeOpacity={0.25} strokeWidth={1.5} />
      <rect x="89" y="19" width="20" height="16" rx="3" fill="currentColor" fillOpacity={0.14} />
      <path {...LINE} d="M89 41h20M89 47h13" strokeWidth={3} strokeOpacity={0.35} />
      <rect x="89" y="56" width="20" height="8" rx="4" fill="currentColor" fillOpacity={0.5} />
      <g clipPath={`url(#${id}b)`}>
        <g className={css.screensScanB}>
          <rect x="84" y="-2" width="30" height="11" fill="currentColor" fillOpacity={0.1} />
          <rect x="84" y="9" width="30" height="2.2" fill="currentColor" fillOpacity={0.65} />
        </g>
      </g>
      <path className={css.screensFrameA} {...LINE} d="M3 15v-6h6M73 9h6v6M3 65v6h6M73 71h6v-6" strokeWidth={1.8} />
      <path className={css.screensFrameB} {...LINE} d="M81 11v-6h6M111 5h6v6M81 71v6h6M111 77h6v-6" strokeWidth={1.8} />
      <g className={css.screensMarks}>
        <g className={css.screensTickA}>
          <circle cx="73" cy="15" r="7.5" fill="currentColor" />
          <path {...TICK} d="M69.6 15l2.4 2.4 4.6-4.9" strokeWidth={1.9} />
        </g>
        <g className={css.screensTickB}>
          <circle cx="111" cy="11" r="7.5" fill="currentColor" />
          <path {...TICK} d="M107.6 11l2.4 2.4 4.6-4.9" strokeWidth={1.9} />
        </g>
      </g>
    </>
  );
}

// ---- The scenes ----

function Scene({ scene }: { scene: SceneKey }) {
  switch (scene) {
    // New: nothing written yet, an empty page.
    case "empty":
      return (
        <g className={css.emptyIn}>
          <Sheet x={32} dashed />
          <path {...LINE} d="M42 34h22M42 42h14" strokeWidth={3.5} strokeOpacity={0.2} />
        </g>
      );

    // The plan being written (Asker): a pencil writes the heading, then each point under it, then the next part. When
    // the page is full it lifts away and a fresh one comes up.
    case "writing":
      return (
        <>
          <rect x="40" y="5" width="52" height="66" rx="8" {...PANEL} strokeOpacity={0.16} />
          <Sheet x={32} />
          <g className={css.writingPage}>
            <Stroke k="writingTitle" d="M42 24h20" w={5} o={1} />
            {[35, 43, 63, 71].map((y, i) => (
              <circle key={y} className={css[`writingB${i}`]} cx="43.5" cy={y} r="1.6" fill="currentColor" fillOpacity={0.6} />
            ))}
            <Stroke k="writingL1" d="M49 35h27" />
            <Stroke k="writingL2" d="M49 43h21" />
            <Stroke k="writingSub" d="M42 54h14" w={4.2} o={0.85} />
            <Stroke k="writingL3" d="M49 63h25" />
            <Stroke k="writingL4" d="M49 71h17" />
          </g>
          {/* The pencil, its tip on the end of the line it's writing. */}
          <g className={css.writingPen}>
            <path d="M0 0l1.1-3.9 7.4-7.4a1.9 1.9 0 0 1 2.7 0l.1.1a1.9 1.9 0 0 1 0 2.7l-7.4 7.4z" fill={PAPER} stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
            <path {...LINE} d="M1.1-3.9l2.8 2.8" strokeWidth={1.2} />
          </g>
        </>
      );

    // A question before the plan can be finished: the line it's about, and a speech bubble that grows out of it.
    case "question":
      return (
        <>
          <Sheet x={26} />
          <path {...LINE} d="M36 23h18" strokeWidth={5} />
          <path {...LINE} d="M36 34h34M36 50h32M36 58h20" strokeWidth={3.5} strokeOpacity={0.4} />
          <Stroke k="askLine" d="M36 42h26" o={1} />
          <g className={css.askBubble}>
            <path
              d="M79 22H95A9 9 0 0 1 104 31V41A9 9 0 0 1 95 50H79A9 9 0 0 1 70 41L62 45 70 36V31A9 9 0 0 1 79 22Z"
              fill={PAPER}
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <Stroke k="askGlyph" d="M83.4 32.4a3.7 3.7 0 1 1 5.2 3.4c-1 .5-1.6 1.2-1.6 2.5" w={2.2} o={1} />
            <circle className={css.askDot} cx="87" cy="42.4" r="1.4" fill="currentColor" />
          </g>
        </>
      );

    // The plan is written and waits for your OK: its lines settle one after another, and the seal lands on it.
    case "planReady":
      return (
        <>
          <Sheet x={26} />
          <path {...LINE} d="M36 23h18" strokeWidth={5} />
          {["M36 34h34", "M36 42h26", "M36 50h32", "M36 58h20", "M36 66h28"].map((d, i) => (
            <Stroke key={d} k={`planL${i}`} d={d} />
          ))}
          <circle className={css.planRing} cx="84" cy="64" r="13" fill="none" stroke="currentColor" strokeWidth={1.5} />
          <g className={css.planSeal}>
            <circle cx="84" cy="64" r="13" fill="currentColor" />
            <path className={css.planTick} pathLength={1} {...TICK} d="M78.5 64l3.8 3.8 7.4-7.8" strokeWidth={2.4} />
          </g>
        </>
      );

    // Approved and queued: other stories wait behind, this one slides up to the front, next to Builder's bench.
    case "queued":
      return (
        <>
          <path {...LINE} d="M6 72h108" strokeWidth={1.5} strokeOpacity={0.22} strokeDasharray="2 5" />
          <rect className={css.queueGhost0} x="6" y="28" width="16" height="32" rx="5" {...PANEL} strokeOpacity={0.16} />
          <rect className={css.queueGhost1} x="27" y="26" width="18" height="36" rx="6" {...PANEL} strokeOpacity={0.2} />
          <g className={css.queueBench}>
            <rect x="86" y="22" width="28" height="42" rx="7" fill={PAPER} fillOpacity={0.5} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="3 4" />
            {/* A hammer: Builder's. */}
            <path {...LINE} d="M94 53l8.5-8.5" strokeWidth={2.4} />
            <path {...LINE} d="M98.5 40.5l8 8" strokeWidth={4.6} />
          </g>
          <g className={css.queueCard}>
            <rect x="52" y="20" width="24" height="46" rx="7" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.8} />
            <path {...LINE} d="M58 32h12M58 39h8" strokeWidth={3} strokeOpacity={0.6} />
          </g>
          <path className={css.queueNext} {...LINE} d="M79 38.5l4 4.5-4 4.5" strokeWidth={2} strokeOpacity={0.6} />
        </>
      );

    // Builder making the change: code typed word by word behind the caret, the line it's on lit softly.
    case "coding":
      return (
        <>
          <Editor />
          <Band k="codingBand" />
          <g className={css.codingBody}>
            <CodeLines typed />
          </g>
          <rect className={css.codingCaret} x="0" y="-3.6" width="2" height="7.2" rx="1" fill="currentColor" />
        </>
      );

    case "screens":
      return <Screens />;

    // Builder reviewing its own work: it reads the change line by line, and a tick lands as each one passes.
    case "selfReview":
      return (
        <>
          <Editor />
          <Band k="reviewBand" />
          <CodeLines />
          <g className={css.reviewMarks}>
            {CODE.map(({ y }, i) => (
              <Stroke key={y} k={`reviewT${i}`} d={`M97.5 ${y}l2.6 2.6 5-5.4`} w={2} o={1} />
            ))}
          </g>
        </>
      );

    // Checker checking it against the story: a magnifier goes down the list, each point is ticked as it's checked,
    // and the verdict's seal lands at the end.
    case "verifying":
      return (
        <>
          <rect x="14" y="8" width="78" height="68" rx="8" {...PANEL} />
          <path {...LINE} d="M24 19h20" strokeWidth={4.5} strokeOpacity={0.9} />
          {[33, 47, 61].map((y, i) => (
            <g key={y}>
              <rect x="24" y={y - 6} width="12" height="12" rx="3.5" fill={PAPER} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
              <path {...LINE} d={`M43 ${y}h${[32, 24, 28][i]}`} strokeWidth={3.5} strokeOpacity={0.4} />
            </g>
          ))}
          <g className={css.verifyMarks}>
            {[33, 47, 61].map((y, i) => (
              <g key={y}>
                <rect className={css[`verifyBox${i}`]} x="24" y={y - 6} width="12" height="12" rx="3.5" fill="currentColor" />
                <path className={css[`verifyTick${i}`]} pathLength={1} {...TICK} d={`M27 ${y}l2.2 2.2 4.4-4.6`} strokeWidth={1.8} />
              </g>
            ))}
            <g className={css.verifySeal}>
              <circle cx="92" cy="14" r="10" fill="currentColor" />
              <path className={css.verifySealTick} pathLength={1} {...TICK} d="M87.6 14l3.1 3.1 5.9-6.3" strokeWidth={2.1} />
            </g>
          </g>
          <g className={css.verifyGlass}>
            <circle r="8.5" fill={PAPER} fillOpacity={0.6} stroke="currentColor" strokeWidth={2} />
            <path {...LINE} d="M6.2 6.2l5.3 5.3" strokeWidth={3} />
          </g>
        </>
      );

    // Built and checked, your review: the preview, and the pointer gliding in to press its button.
    case "review":
      return (
        <>
          <rect x="8" y="10" width="96" height="64" rx="8" {...PANEL} />
          <path {...LINE} d="M8 22h96" strokeOpacity={0.18} strokeWidth={1.5} />
          {[16, 22, 28].map((x) => (
            <circle key={x} cx={x} cy="16" r="2" fill="currentColor" fillOpacity={0.35} />
          ))}
          <rect x="16" y="30" width="34" height="30" rx="4" fill="currentColor" fillOpacity={0.12} />
          <path {...LINE} d="M58 34h30M58 42h22" strokeWidth={3.5} strokeOpacity={0.35} />
          <rect className={css.tryButton} x="58" y="51" width="30" height="11" rx="5.5" fill="currentColor" fillOpacity={0.85} />
          <circle className={css.tryRipple} cx="76" cy="58" r="7" fill="none" stroke="currentColor" strokeWidth={1.5} />
          <path className={css.tryPointer} d="M76 58l0 14 4-4 3.4 6.4 2.6-1.4-3.4-6.2 5.6-.6z" fill={PAPER} stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
        </>
      );

    // The pull request, waiting for the person who merges (Shubham, 2 Dec: "change the animation for pull request"): the
    // pull request as a card, its title and state, its checks ticking in one after the other, its Merge button; then a
    // dotted line hands it over to a person, and a speech bubble with three dots says they still have to do it. It
    // plays once and holds, since a person, not a robot, has it now.
    case "pr":
      return (
        <>
          <g className={css.prCard}>
            <rect x="6" y="8" width="78" height="70" rx="8" {...PANEL} />
            <Stroke d="M15 20h30" o={0.55} />
            <rect x="52" y="15" width="24" height="10" rx="5" fill="currentColor" fillOpacity={0.16} />
            <path {...LINE} d="M6 30h78" strokeOpacity={0.14} strokeWidth={1.5} />
            <Stroke d="M26 40h32" w={3} o={0.3} />
            <Stroke d="M26 51h24" w={3} o={0.3} />
          </g>
          {[40, 51].map((y, i) => (
            <g key={y}>
              <circle className={css[`prCheck${i}`]} cx="17" cy={y} r="3.8" fill="currentColor" />
              <path className={css[`prTick${i}`]} pathLength={1} {...TICK} d={`M15.1 ${y}l1.4 1.4 2.9-3`} strokeWidth={1.6} />
            </g>
          ))}
          <rect className={css.prButton} x="15" y="59" width="32" height="10" rx="5" fill="currentColor" fillOpacity={0.85} />
          <path className={css.prLink} {...LINE} d="M51 64h14c9 0 15-2.6 21-6.6" strokeWidth={1.6} strokeOpacity={0.45} strokeDasharray="2.5 3.5" />
          <g className={css.prPerson}>
            <circle cx="103" cy="52" r="11" fill={PAPER} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.5} />
            <circle cx="103" cy="48.5" r="3.8" fill="currentColor" fillOpacity={0.55} />
            <path d="M96.1 60.6c1.4-3.9 4-6 6.9-6s5.5 2.1 6.9 6a11 11 0 0 1-13.8 0z" fill="currentColor" fillOpacity={0.55} />
          </g>
          <g className={css.prBubble}>
            <rect x="92" y="23" width="22" height="13" rx="6.5" {...PANEL} />
            {[97.5, 103, 108.5].map((x, i) => (
              <circle key={x} className={css[`prDot${i}`]} cx={x} cy="29.5" r="1.6" fill="currentColor" fillOpacity={0.7} />
            ))}
          </g>
        </>
      );

    // Merged: main, the branch drawn out of it and back with its two changes on it, and the seal landing where it joins.
    case "merged":
      return (
        <>
          <Stroke k="mergeMain" d="M10 60h100" w={2.2} o={0.35} />
          <Stroke k="mergeBranch" d="M26 60c0-15 8-27 22-27h20c14 0 22 12 22 27" w={2.2} o={1} />
          <circle cx="26" cy="60" r="4" fill="currentColor" />
          <circle className={css.mergeC0} cx="50" cy="33" r="4" fill={PAPER} stroke="currentColor" strokeWidth={2} />
          <circle className={css.mergeC1} cx="68" cy="33" r="4" fill={PAPER} stroke="currentColor" strokeWidth={2} />
          <circle className={css.mergePulse} cx="90" cy="60" r="11" fill="none" stroke="currentColor" strokeWidth={1.5} />
          <g className={css.mergeTarget}>
            <circle cx="90" cy="60" r="11" fill="currentColor" />
            <path className={css.mergeTick} pathLength={1} {...TICK} d="M85 60l3.4 3.4 6.6-7" strokeWidth={2.2} />
          </g>
        </>
      );

    // Finished with nothing to merge: the ring closes, the tick draws itself, and it settles with one ripple.
    case "done":
      return (
        <>
          <circle className={css.doneRipple} cx="60" cy="42" r="26" fill="none" stroke="currentColor" strokeWidth={1.5} />
          <circle cx="60" cy="42" r="26" fill={PAPER} />
          <circle className={css.doneRing} pathLength={1} cx="60" cy="42" r="26" fill="none" stroke="currentColor" strokeOpacity={0.35} strokeWidth={1.8} strokeLinecap="round" transform="rotate(-90 60 42)" />
          <Stroke k="doneTick" d="M48 42l8 8 16-17" w={3.2} o={1} />
        </>
      );

    // Stopped: the warning sign comes up and shakes once.
    case "stuck":
      return (
        <g className={css.stuckShake}>
          <path className={css.stuckSign} d="M60 14L88 66H32z" fill={PAPER} stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" />
          <Stroke k="stuckBar" d="M60 33v15" w={3} o={1} />
          <circle className={css.stuckDot} cx="60" cy="56" r="2" fill="currentColor" />
        </g>
      );

    // Cancelled: nothing more will happen. The ring closes and the line goes through it.
    case "cancelled":
      return (
        <>
          <circle cx="60" cy="42" r="24" fill={PAPER} />
          <circle className={css.cancelRing} pathLength={1} cx="60" cy="42" r="24" fill="none" stroke="currentColor" strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" transform="rotate(-90 60 42)" />
          <Stroke k="cancelSlash" d="M43 59l34-34" w={2} o={0.45} />
        </>
      );
  }
}

/**
 * The scene for a status. When the status changes, the old scene fades out as the new one comes in, the two overlapping
 * (the old one a little faster: exits are quicker than entrances), and the new one plays from its start. Only the new
 * one moves, rising from just under full size; the old one only fades, so the two never pull against each other
 * (Shubham, 30 Nov: "dont make the jerk"). Their colour is the panel's, which fades as the panel's tint does.
 */
/** `still`: the robot in it has stopped answering (a stalled run), so its loop holds, like a paused one. */
export function StatusScene({ scene, still = false, className = "" }: { scene: SceneKey; still?: boolean; className?: string }) {
  const reduce = Boolean(useReducedMotion());
  const paused = usePausedMotion();
  return (
    <span aria-hidden="true" className={`relative block aspect-[10/7] ${className}`}>
      <AnimatePresence initial={false}>
        <motion.svg
          key={scene}
          viewBox="0 0 120 84"
          className={`absolute inset-0 block size-full overflow-visible ${paused || still ? css.hold : ""}`}
          initial={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
          animate={{ opacity: 1, scale: 1, transition: { duration: reduce ? 0.12 : 0.36, ease: EASE } }}
          exit={{ opacity: 0, transition: { duration: reduce ? 0.1 : 0.24, ease: [0.4, 0, 1, 1] as const } }}
        >
          <Scene scene={scene} />
        </motion.svg>
      </AnimatePresence>
    </span>
  );
}
