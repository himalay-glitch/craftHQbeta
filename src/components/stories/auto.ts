import type { NeedKind, StoryStatus } from "@/types/dashboard";
import { letter, type QuestionEntry } from "./questions";

// Auto's rules (Shubham, 30 Nov), in one place and with no page state, so the CraftHQ API can own them later and the
// page only shows the result. A story waits on a person at a few known steps. On Auto the PM takes each one itself,
// with its own recommended option, and carries on. It stops for what a person has to do: a question it has no
// recommendation for, a conflict where both sides can't stay, a build that stopped twice, a sign-in. Merging and
// cancelling are never steps here: a person does those, in both modes (DESIGN.md §1.1).

/** Who decided, in the chat's lines, the answer's byline and the Decisions list. */
export const AUTO_BY = "PM on Auto";

/** Auto, said on a decision that's still on screen: what the PM would do, with `go` to let it ("Let the PM go ahead");
 *  or why Auto stops here, with no button. */
export interface AutoLine {
  text: string;
  go?: () => void;
}

/** Changing an answer the PM gave on Auto: once the story is built it means a rebuild; `locked` says why it can't be
 *  changed right now (a robot is mid-round). */
export interface AutoChange {
  rebuilds: boolean;
  locked?: string;
}

/** How long the PM takes over a step before it acts, so the step is seen arriving first. */
export const AUTO_BEAT_MS = 1600;

/** A step where the story waits on a person. */
export type Gate =
  | { kind: "triage" }
  | { kind: "question"; entry: QuestionEntry; aboutMain: boolean }
  | { kind: "plan" }
  | { kind: "review"; prOpen: boolean; prNo: number }
  | { kind: "conflict"; inReview: boolean }
  | { kind: "stopped"; retried: boolean }
  | { kind: "blocked" }
  | { kind: "direction" };

/** What Auto does at a step: go (and what it would do, to finish "the PM would …"), or stop (and why, to finish
 *  "Auto stops here: …"). */
export type AutoMove =
  | { go: "plan" | "approve" | "createPr" | "settle" | "retry"; would: string }
  | { go: "answer"; entryId: string; option: number; would: string }
  | { stop: string };

interface Waiting {
  status: StoryStatus;
  need?: NeedKind;
  /** It's the viewer's turn (not a teammate's). */
  yours: boolean;
  /** GitHub refused the pull request's update. */
  blocked: boolean;
  /** Creating the pull request found a conflict with main, or (inReview) another story merged while this one was in
   *  review and it was compared straight away (Shubham, 14 Dec). */
  conflict: boolean;
  inReview?: boolean;
  /** The first open question, and whether it's the one about main removing something this story needs. */
  question?: QuestionEntry;
  aboutMain: boolean;
  prOpen: boolean;
  prNo: number;
  /** Auto already tried the stopped build again once. */
  retried: boolean;
}

/** The step the story waits at, in the order the page picks its decision card; null when nothing waits on the viewer. */
export function gateOf(s: Waiting): Gate | null {
  if (s.need === "stuck") return { kind: "stopped", retried: s.retried };
  if (s.status === "pull_request" && s.blocked) return { kind: "blocked" };
  if (s.conflict && s.status === "in_review") return { kind: "conflict", inReview: Boolean(s.inReview) };
  // A new story nobody has looked at yet: planning is its first step.
  if (s.status === "new" && !s.need) return { kind: "triage" };
  if (!s.yours) return null;
  switch (s.need) {
    case "review":
      return { kind: "review", prOpen: s.prOpen, prNo: s.prNo };
    case "planning":
      return { kind: "plan" };
    case "decision":
      return s.question ? { kind: "question", entry: s.question, aboutMain: s.aboutMain } : null;
    case "triage":
      return { kind: "triage" };
    case "next":
      return { kind: "direction" };
    default:
      return null;
  }
}

/** One name per step, so the page can tell a step that just arrived from one that was already waiting. */
export const gateId = (g: Gate) => (g.kind === "question" ? `question:${g.entry.id}` : g.kind);

export function autoMove(g: Gate): AutoMove {
  switch (g.kind) {
    case "triage":
      return { go: "plan", would: "start planning" };
    case "question": {
      if (g.aboutMain) return { stop: "main changed what this story needs, and both sides can’t stay" };
      const rec = g.entry.recommended;
      if (!rec) return { stop: "this question has no recommended option" };
      return { go: "answer", entryId: g.entry.id, option: rec.option, would: `answer ${letter(rec.option)}, its recommended option` };
    }
    case "plan":
      return { go: "approve", would: "approve the plan and start the build" };
    case "review":
      return { go: "createPr", would: g.prOpen ? `update pull request #${g.prNo}` : "create the pull request" };
    case "conflict":
      // Found while you review: settled and rebuilt, then the review comes back (Auto takes that next, as its own step).
      return g.inReview
        ? { go: "settle", would: "resolve the conflict keeping both sides, rebuild it and run the checks again" }
        : { go: "settle", would: "resolve the conflict keeping both sides, rebuild it, run the checks again and create the pull request" };
    case "stopped":
      return g.retried ? { stop: "the build stopped again after one more try" } : { go: "retry", would: "try the build once more" };
    case "blocked":
      return { stop: "GitHub has to be reconnected by a person" };
    case "direction":
      return { stop: "no step applies, so it needs a person to say what’s next" };
  }
}
