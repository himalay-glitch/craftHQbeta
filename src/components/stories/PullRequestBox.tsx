import { useId, type ReactNode } from "react";
import { BTN_SECONDARY } from "./controls";
import { SelectField } from "@/components/settings/ui";
import { PanelSection } from "./PanelSection";

import { Tip } from "./Tip";
// The story's pull request, in place of the Code part (Shubham, 30 Nov, from screenshots of the live product's own
// section: "title pull request, having the options, and each option changes the CTA"). The live section's parts, in
// its order and its words: the repository and number, the state, who confirmed that state and when, a box to set the
// state by hand (Draft, Open, Merged, Closed without merging), and one button. While the pull request is a draft or
// open the button is "Update PR"; once it's merged or closed without merging it's "Create PR" (a new one). Robots
// never merge: a person does that on GitHub and confirms it here.
// Two things the screenshots didn't show, added because the box would be a dead end without them: before any pull
// request exists it offers "Create PR" once there's a build to make one from, and before that it says none exists yet.

export type PrState = "none" | "draft" | "open" | "merged" | "closed";
export type SetPrState = Exclude<PrState, "none">;

const OPTIONS: { value: SetPrState; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "open", label: "Open" },
  { value: "merged", label: "Merged" },
  { value: "closed", label: "Closed without merging" },
];

/** The state's chip: its word, in its tone (DESIGN.md §7.12: neutral, active, positive). */
const CHIP: Record<SetPrState, { label: string; tone: string }> = {
  draft: { label: "Draft", tone: "bg-field text-muted-foreground" },
  open: { label: "Open", tone: "bg-selected text-primary-strong" },
  merged: { label: "Merged", tone: "bg-success-tint text-success-ink" },
  closed: { label: "Closed", tone: "bg-field text-muted-foreground" },
};

const NOTE = "m-0 text-xs text-pretty text-muted-foreground";

interface PullRequestBoxProps {
  /** The repository's name: "we-pop". */
  repo: string;
  state: PrState;
  number: number;
  /** Who last confirmed its state, and when: "30 Nov 2026, 12:49 pm IST", "Shubham". */
  confirmed?: { at: string; by?: string };
  /** There's a build to make a pull request from. */
  built: boolean;
  /** Why nothing here can be changed right now (a robot holds the story, or it's with a teammate). */
  locked?: string;
  /** Sets the state by hand. */
  onState: (state: SetPrState) => void;
  /** "Update PR" or "Create PR". */
  onPush: () => void;
  /** From 1024 px: a white box of its own that folds, like the other parts. */
  boxed?: boolean;
  /** The code's lines under the live product's parts: the pull request's own state, latest main, the build and its
   *  checks (StoryActivity's CodeRows), so what the chat says about them is here too (2 Dec). */
  code?: ReactNode;
  /** What's going on in those lines ("In progress", "Stopped"): it opens the box, as anything going on does. */
  going?: string;
}

export function PullRequestBox({ repo, state, number, confirmed, built, locked, onState, onPush, boxed, code, going }: PullRequestBoxProps) {
  const selectId = useId();
  const has = state !== "none";
  // A draft or an open pull request is updated; after it's merged or closed, the next one is created.
  const live = state === "draft" || state === "open";

  return (
    // A draft or open pull request is what's going on: it waits for a person to merge it, so the box opens (30 Nov).
    // So does the code being built, checked or brought up to date with main, or stuck (2 Dec).
    <PanelSection id="pr" title="Pull request" boxed={boxed} going={going ?? (live ? "Waiting to be merged" : undefined)} summary={has ? `#${number} · ${CHIP[state].label}` : "None yet"}>
      <div className="mt-2 flex flex-col gap-2.5">
        {has && (
          <>
            <p className="m-0 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-5 items-center rounded-md bg-field px-1.5 font-mono text-xs text-muted-foreground">
                {repo} · #{number}
              </span>
              <span className={`inline-flex h-5 items-center rounded-full px-2 text-xs font-medium ${CHIP[state].tone}`}>{CHIP[state].label}</span>
            </p>
            {confirmed && (
              <p className={NOTE}>
                confirmed {confirmed.at}
                {confirmed.by ? ` by ${confirmed.by}` : ""}
              </p>
            )}
            <label htmlFor={selectId} className="sr-only">
              Pull request state
            </label>
            <SelectField id={selectId} value={state} onChange={(v) => onState(v as SetPrState)} disabled={Boolean(locked)}>
              {OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </>
        )}
        {has || built ? (
          <>
            {/* A disabled button gets no pointer events, so the reason's tooltip sits on a wrapper that keyboard focus can reach. */}
            <Tip label={locked}>
              <span className="self-start" tabIndex={locked ? 0 : undefined}>
                <button type="button" onClick={onPush} disabled={Boolean(locked)} className={BTN_SECONDARY}>
                  {live ? "Update PR" : "Create PR"}
                </button>
              </span>
            </Tip>
            {live && <p className={NOTE}>Pushes the newest commits and refreshes its title and description.</p>}
            <p className={NOTE}>Your branch is on your workspace: it is checked when you press Create PR.</p>
          </>
        ) : (
          <p className={NOTE}>No pull request yet. It comes after the build.</p>
        )}
        {code && <div className="border-t border-border pt-1.5">{code}</div>}
      </div>
    </PanelSection>
  );
}
