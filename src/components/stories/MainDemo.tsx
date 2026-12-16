import { useId, useState } from "react";
import { Check, Info, Play, RotateCcw } from "lucide-react";
import { BTN_PRIMARY, ICON_BTN } from "./controls";
import { Collapse } from "./Collapse";
import { Tip } from "./Tip";

export interface MainDemoStep {
  /** What happens: "hq-8 and hq-12 merge into main". */
  label: string;
  /** What happened in the live product at this point (hq-35, 17–25 Nov), so the difference is plain. */
  live: string;
  run: () => void;
}

interface MainDemoProps {
  steps: MainDemoStep[];
  /** Steps done so far: the next one is the one Play plays. */
  at: number;
  /** Why the next step waits, if it does ("Press Reconnect GitHub on the card first"). */
  wait?: string;
  /** The strip's name: hq-35's by default; hq-26's is "Demo · two stories, the same lines" (14 Dec). */
  title?: string;
  /** The line once every step has played (hq-26: "Done. Skye got this notice:", with the notice under the strip). */
  end?: string;
}

/**
 * Demo only, on hq-35 (Shubham, 26 Nov: "showcase it with the same story") and hq-26 (14 Dec, "Rebase to main"):
 * plays a story's moments one step at a time. One slim line at the top of the chat, in the page's flow, so it covers
 * nothing (Shubham, 14 Dec: the three-line strip took too much room; "small, but not so small it can't be seen"):
 * Play, which step, its name at reading size, and Start over. What to look at during the step folds open under the
 * line from the (i) button; it's never only in a tooltip. While the robots work, the line says what to wait for.
 */
export function MainDemo({ steps, at, wait, title = "Demo · hq-35 and main", end = "Every step has played" }: MainDemoProps) {
  const done = at >= steps.length;
  const step = done ? null : steps[at];
  const [more, setMore] = useState(false);
  const moreId = useId();
  const look = step ? step.live : "Start over to see it again.";
  return (
    <aside aria-label={`Demo controls: ${title}`} className="rounded-card border border-dashed border-border-control-hover bg-background p-1">
      <div className="flex min-h-8 items-center gap-2">
        {step && !wait ? (
          <button type="button" onClick={step.run} className={`${BTN_PRIMARY} flex-none`}>
            <Play aria-hidden="true" size={14} strokeWidth={2} />
            Play
          </button>
        ) : (
          // Waiting on the robots or on you, or every step has played: a quiet chip where Play was.
          <span className="inline-flex h-8 flex-none items-center gap-1.5 rounded-full bg-card px-3 text-xs font-medium text-muted-foreground ring-1 ring-border">
            {step ? <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" /> : <Check aria-hidden="true" size={14} strokeWidth={2} />}
            {step ? "Wait" : "Done"}
          </span>
        )}
        {/* From 640 px one line, the name cut if it must be; on phones the count and the name flow as one sentence. */}
        <p className="m-0 min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2" aria-live="polite">
          <span className="mr-2 text-xs text-muted-foreground tabular-nums sm:mr-0 sm:flex-none">{step ? `Demo ${at + 1}/${steps.length}` : "Demo"}</span>
          <Tip label={wait ?? step?.label ?? end}>
            <span className={`text-sm text-pretty sm:min-w-0 sm:truncate ${wait ? "text-muted-foreground" : "font-medium text-foreground"}`}>
              {wait ?? (step ? step.label : end)}
            </span>
          </Tip>
        </p>
        <Tip label={more ? "Hide what to look at" : "What to look at"}>
          <button
            type="button"
            aria-label="What to look at"
            aria-expanded={more}
            aria-controls={moreId}
            onClick={() => setMore((m) => !m)}
            className={`${ICON_BTN} flex-none ${more ? "bg-field text-foreground" : ""}`}
          >
            <Info aria-hidden="true" size={16} strokeWidth={1.75} />
          </button>
        </Tip>
        <Tip label="Start over">
          <button type="button" aria-label="Start the demo over" onClick={() => window.location.reload()} className={`${ICON_BTN} flex-none`}>
            <RotateCcw aria-hidden="true" size={16} strokeWidth={1.75} />
          </button>
        </Tip>
      </div>
      <Collapse open={more} id={moreId}>
        <p className="m-0 px-3 pt-1 pb-1.5 text-xs text-pretty text-muted-foreground">{look}</p>
      </Collapse>
    </aside>
  );
}
