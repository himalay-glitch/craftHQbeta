import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { DropdownMenu } from "radix-ui";
import { Check, X } from "lucide-react";
import { MENU_ITEM, MENU_SEPARATOR, TAP_AREA } from "@/components/stories/controls";
import { Tip } from "@/components/stories/Tip";
import { AUTO_ATTR, clearSwitched, MODE_KEY, MODES_ON, pickMode, undoSwitched, useFlows, useMode, useSwitched, type Mode, type Switched } from "./mode";
import "./mode.css";

// Before the page wakes: the saved mode, set on the control itself as the HTML is read, so someone on Auto never sees
// "Manual" picked for a moment on every page (the page is rendered ahead of time, where the mode isn't known).
// The same script puts Auto on <html>, so the page's background is in its colours from the first paint too (mode.css).
const PAINT = `try{if(JSON.parse(localStorage.getItem(${JSON.stringify(MODE_KEY)})||"{}").mode==="auto"){document.currentScript.parentElement.dataset.mode="auto";document.documentElement.setAttribute(${JSON.stringify(AUTO_ATTR)},"")}}catch(e){}`;

// The two names sit over one white tile (a hairline ring, no shadow) that slides from one to the other when you switch
// (Shubham, 30 Nov: "smooth, from left to right and the same back"). The names are equally wide, so the tile only
// moves, it never changes size. Where it rests comes from the control's own data-mode, so it's right from the first
// paint and never slides on a page load.
const SEG =
  "relative z-(--z-sticky) inline-flex h-7 items-center justify-center rounded-md px-3 text-body leading-5 font-medium outline-none " +
  "transition-colors duration-(--duration-base) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:h-9 " +
  TAP_AREA;
const TILE =
  "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-card ring-1 ring-border-card " +
  "transition-transform duration-(--duration-base) ease-out group-data-[mode=auto]:translate-x-full motion-reduce:transition-none";
const MANUAL = "text-foreground group-data-[mode=auto]:text-muted-foreground group-data-[mode=auto]:hover:text-foreground";
const AUTO = "text-muted-foreground hover:text-foreground group-data-[mode=auto]:text-foreground";

const SAID: Record<Mode, string> = {
  auto: "Auto is on. From the next step, the PM takes its recommended option and carries on.",
  manual: "Manual is on. Work that is running finishes its step, then waits for you.",
};
/** What each mode does, in a sentence: the control's tooltips, and under the names in the account menu. */
const DOES: Record<Mode, string> = {
  manual: "The robots stop at each step and wait for you.",
  auto: "The PM takes its recommended option at each step and carries on. A person still merges.",
};

const SAID_MS = 6000;

/**
 * What the switch just did, with Undo: the app's toast (DESIGN.md §6.5: inverse, one action, 6 s, paused while hovered
 * or focused, announced politely), but under the control at the top right instead of the bottom of the page. On a
 * story, a decision waits at the bottom centre, and switching to Auto adds "Let the PM go ahead" to it: a toast there
 * would cover the very button the switch brought. It also goes when you press anything else, so it never lingers
 * over what you do next.
 */
function Said({ switched }: { switched: Switched | null }) {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!switched || paused) return;
    const timer = window.setTimeout(clearSwitched, SAID_MS);
    return () => window.clearTimeout(timer);
  }, [switched, paused]);
  useEffect(() => {
    if (!switched) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node && box.current?.contains(e.target))) clearSwitched();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [switched]);

  return (
    <div ref={box} role="status" aria-live="polite" className="pointer-events-none fixed top-[calc(var(--bar-h)+8px)] right-4 left-4 z-(--z-modal-popover) flex justify-end">
      <AnimatePresence>
        {switched && (
          <motion.div
            key={switched.key}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="pointer-events-auto flex min-h-11 max-w-[min(420px,100%)] items-center gap-4 rounded-lg bg-inverse py-2 pr-2 pl-4 text-body leading-5 text-white"
          >
            <span className="min-w-0 flex-1 text-pretty">{SAID[switched.mode]}</span>
            <button
              type="button"
              onClick={undoSwitched}
              className="flex-none rounded-sm font-medium text-on-inverse-link underline-offset-2 hover:underline"
            >
              Undo
            </button>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={clearSwitched}
              className="inline-flex size-7 flex-none items-center justify-center rounded-full text-on-inverse/70 transition-colors hover:bg-on-inverse/10 hover:text-white"
            >
              <X aria-hidden="true" size={16} strokeWidth={1.75} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Manual | Auto, in the top bar left of the bell (Shubham, 30 Nov). Both names show, the picked one is filled, and one
 * click switches: the tile slides, the page's colours change with the mode (mode.css), and a line says what changed
 * and offers Undo (DESIGN.md §6.11, §7.11). Switching sends nothing anywhere by itself: it applies from each story's
 * next step, and what was already waiting stays with you.
 * Below 768 px the bar has no room beside the project's name, so the same choice is two rows in the account menu
 * (ModeMenuRows); what changed is said from here at every width.
 */
export function ModeSwitch() {
  // Hidden while Manual | Auto is off (mode.ts, MODES_ON).
  return MODES_ON ? <ModeSwitchOn /> : null;
}

function ModeSwitchOn() {
  const { mode } = useMode();
  const switched = useSwitched();
  const flows = useFlows();
  // Where on the screen's edge the light starts: the direction of the name just pressed, seen from the middle of the
  // screen, in degrees clockwise from straight up. From the account menu or Undo, the top right corner.
  const [edgeFrom, setEdgeFrom] = useState(45);
  const pick = (next: Mode, pressed: HTMLElement) => {
    const box = pressed.getBoundingClientRect();
    const dx = box.left + box.width / 2 - window.innerWidth / 2;
    const dy = window.innerHeight / 2 - (box.top + box.height / 2);
    setEdgeFrom(Math.round((Math.atan2(dx, dy) * 180) / Math.PI));
    pickMode(next);
  };
  // Awake: from here a change of mode may fade the page's colours (never the first paint).
  useEffect(() => {
    document.documentElement.setAttribute("data-wash-ready", "");
  }, []);

  return (
    <>
      <div
        role="group"
        aria-label="How your stories run"
        data-mode={mode}
        // The script below may already have set data-mode to the saved one.
        suppressHydrationWarning
        className="group relative grid flex-none grid-cols-2 rounded-lg bg-field p-0.5 max-md:hidden"
      >
        <span aria-hidden="true" className={TILE} />
        <Tip side="bottom" label={DOES.manual}>
          <button type="button" aria-pressed={mode === "manual"} onClick={(e) => pick("manual", e.currentTarget)} className={`${SEG} ${MANUAL}`}>
            Manual
          </button>
        </Tip>
        <Tip side="bottom" label={DOES.auto}>
          <button type="button" aria-pressed={mode === "auto"} onClick={(e) => pick("auto", e.currentTarget)} className={`${SEG} ${AUTO}`}>
            Auto
          </button>
        </Tip>
        <script dangerouslySetInnerHTML={{ __html: PAINT }} />
      </div>
      {/* Picking Auto: a light starts at the control and wraps the edge of the screen, glows for a moment, then rests
          as a thin line while Auto is on (Shubham, 30 Nov; mode.css, where the line at rest is drawn on <html>). One
          element per switch, so each plays once. Nothing here sits over the content. */}
      {flows > 0 && mode === "auto" && (
        <span key={flows} aria-hidden="true" className="mode-edge" style={{ "--edge-from": `${edgeFrom}deg` } as CSSProperties}>
          <i className="mode-edge-glow" />
          <i className="mode-edge-line" />
        </span>
      )}
      <Said switched={switched} />
    </>
  );
}

/**
 * The same choice below 768 px, as rows in the account menu: both names, each with what it does, and a tick on the one
 * that's on. One tap switches and closes the menu; the toast offers Undo. Rendered inside a DropdownMenu.Content.
 */
export function ModeMenuRows() {
  return MODES_ON ? <ModeMenuRowsOn /> : null;
}

function ModeMenuRowsOn() {
  const { mode } = useMode();
  return (
    <div className="md:hidden">
      <DropdownMenu.Label className="px-4 pt-1.5 pb-1 text-caption leading-4 text-muted-foreground">How your stories run</DropdownMenu.Label>
      <DropdownMenu.RadioGroup value={mode} onValueChange={(next) => pickMode(next === "auto" ? "auto" : "manual")}>
        {(["manual", "auto"] as const).map((m) => (
          <DropdownMenu.RadioItem key={m} value={m} className={`${MENU_ITEM} h-auto items-start py-2`}>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{m === "manual" ? "Manual" : "Auto"}</span>
              <span className="block text-caption leading-4 text-pretty text-muted-foreground">{DOES[m]}</span>
            </span>
            <DropdownMenu.ItemIndicator className="mt-0.5 flex-none">
              <Check aria-hidden="true" size={16} strokeWidth={1.75} />
            </DropdownMenu.ItemIndicator>
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
      <DropdownMenu.Separator className={MENU_SEPARATOR} />
    </div>
  );
}
