import { Play, RotateCcw, Route } from "lucide-react";
import { BTN_PRIMARY, ICON_BTN } from "./controls";
import { Tip } from "@/components/dashboard/Tip";
import type { JourneyChapter } from "./journey";

export interface JourneyStepView {
  key: string;
  chapter: JourneyChapter;
  label: string;
  look: string;
  done: boolean;
}

interface JourneyDemoProps {
  steps: JourneyStepView[];
  /** The step Play plays: the first one not done yet (steps.length when every one is). */
  at: number;
  /** Why it can't be played yet ("Watch the chat and the right side…"). */
  wait?: string;
  onPlay: () => void;
  onRestart: () => void;
}

/**
 * Demo only, on hq-100 (journey.ts): the whole story, one step at a time. A slim strip at the top of the chat, in the
 * page's flow, so it covers nothing: the chapter and step you're on, what happens, where to look on both sides of the
 * page, Play, and Start over. Its dots go chapter by chapter, filled once a step is done, however it was done.
 */
export function JourneyDemo({ steps, at, wait, onPlay, onRestart }: JourneyDemoProps) {
  const finished = at >= steps.length;
  const step = finished ? null : steps[at];
  // The chapters in order, each with its steps, for the dots.
  const chapters: { name: JourneyChapter; steps: { s: JourneyStepView; i: number }[] }[] = [];
  steps.forEach((s, i) => {
    const last = chapters.at(-1);
    if (last?.name === s.chapter) last.steps.push({ s, i });
    else chapters.push({ name: s.chapter, steps: [{ s, i }] });
  });

  return (
    // Where the words and the buttons don't fit side by side (phones), the buttons go on a row of their own, on the right.
    <aside aria-label="Demo controls" className="flex flex-wrap items-start gap-x-3 gap-y-1 rounded-2xl border border-dashed border-[var(--ctl-h)] bg-[#FAFAFA] py-2 pr-2 pl-3">
      <Route aria-hidden="true" size={16} strokeWidth={1.75} className="mt-0.5 flex-none text-[var(--tx2)]" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--tx2)]">
          <span>Demo · {step ? step.chapter : "start to end"}</span>
          <span aria-hidden="true" className="flex items-center gap-2">
            {chapters.map((ch) => (
              <span key={ch.name} title={ch.name} className="flex items-center gap-[3px]">
                {ch.steps.map(({ s, i }) => (
                  <span key={s.key} className={`size-1.5 rounded-full ${s.done ? "bg-[var(--tx)]" : i === at ? "bg-[var(--cta)]" : "bg-[#D4D4D8]"}`} />
                ))}
              </span>
            ))}
          </span>
          <span className="tabular-nums">{finished ? "done" : `${at + 1} of ${steps.length}`}</span>
        </p>
        <p className="m-0 mt-0.5 text-sm font-medium text-pretty text-[var(--tx)]">{step ? step.label : "Every step has played"}</p>
        <p className="m-0 mt-0.5 line-clamp-3 text-xs text-pretty text-[var(--tx2)] sm:line-clamp-2" title={step?.look} aria-live="polite">
          {wait ? (
            <>
              <span className="font-medium text-[var(--tx)]">{wait}</span> {step?.look}
            </>
          ) : step ? (
            step.look
          ) : (
            "Start over to play it again. Nothing here is saved."
          )}
        </p>
      </div>
      <span className="ml-auto flex flex-none items-center gap-1 self-center">
        {step && !wait && (
          <button type="button" onClick={onPlay} className={BTN_PRIMARY}>
            <Play aria-hidden="true" size={14} strokeWidth={2} />
            Play
          </button>
        )}
        <Tip label="Start over">
          <button type="button" aria-label="Start the demo over" onClick={onRestart} className={ICON_BTN}>
            <RotateCcw aria-hidden="true" size={16} strokeWidth={1.75} />
          </button>
        </Tip>
      </span>
    </aside>
  );
}
