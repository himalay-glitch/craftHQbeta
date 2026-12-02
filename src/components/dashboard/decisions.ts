import type { NeedKind, Story } from "@/types/dashboard";
import type { StoryAction } from "./StoryPanel";

// Each story in Needs you, as a state card: why it's here, what it needs, what happens if nobody acts, and the
// fastest safe move. The whole conversation (every answer, your own words) stays in the story's chat; the card says
// enough to sort the queue, and to act when the move is safe because its reason is on the card (DESIGN.md §2.2).

/** The one move a card offers, with the reason beside it. */
export interface QuickMove {
  /** The button: "Go with recommended", "Rebuild it". */
  button: string;
  /** What it chooses, as the agent or the step says it: "Keep Poll as “Coming soon” for now". */
  answer: string;
  /** Why, or what it does: shown under the answer, so the button is never pressed blind. */
  why: string;
  action: StoryAction;
  /** Said on the card as it leaves ("Rebuilding on the latest code."). */
  says: string;
}

export interface Evidence {
  text: string;
  tone: "positive" | "negative" | "neutral";
}

/** Why a story is in the queue. Not a status (the card's status pill says that, DESIGN.md §7.12): the kind of thing
 *  it's waiting for, so the deck reads as different asks, not one long list of "Needs input". */
export type Reason = "question" | "plan" | "review" | "stopped" | "new" | "next";

export const REASON_LABEL: Record<Reason, string> = {
  question: "Question",
  plan: "Plan to approve",
  review: "Review",
  stopped: "Stopped",
  new: "New story",
  next: "No next step",
};

export interface Decision {
  reason: Reason;
  /** What it needs, in a line or two: the card's headline. */
  question: string;
  evidence: Evidence[];
  /** The agent's tags for the question ("This week", "Global"), in the card's top line. */
  tags?: string[];
  /** The fastest safe move. None when the agent recommends nothing: the card then sends you to the story. */
  move?: QuickMove;
  /** The agent's answers, by name, when it recommends none, so the card still says what's being asked. */
  answers?: string[];
  /** How many answers the agent offered, when it offered some. */
  answerCount?: number;
  /** What goes ahead if nobody acts, by when (an ISO date), anything that comes with it, and whether it's the move. */
  fallback?: { label: string; by: string; note?: string; isMove: boolean };
  /** The way into the story for anything else: its chat for a question, the story for the rest. */
  open: { label: string; to: "chat" | "story" };
}

const firstSentence = (text: string) => text.split(/(?<=\.)\s/)[0];
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Why a stuck story stopped, in a few words ("Preview could not start"), for its card beside the deck. */
export const stuckReason = (story: Story) => (story.action ? firstSentence(story.action).replace(/\.$/, "") : "Not being picked up");

export function decisionFor(story: Story): Decision {
  const need = story.need as NeedKind;
  switch (need) {
    case "decision": {
      const q = story.question;
      if (q && q.options.length > 0) {
        const rec = q.recommended ? q.options[q.recommended.option] : undefined;
        const fallback = q.fallback ? q.options[q.fallback.option] : undefined;
        return {
          reason: "question",
          question: q.text,
          evidence: [],
          tags: q.facts,
          move:
            rec && q.recommended
              ? {
                  button: "Go with recommended",
                  answer: rec.label,
                  why: q.recommended.why,
                  action: { type: "answer", text: rec.label },
                  says: "Answer sent. The plan gets updated.",
                }
              : undefined,
          answers: rec ? undefined : q.options.map((o) => o.label),
          answerCount: q.options.length,
          fallback:
            fallback && q.fallback
              ? { label: fallback.label, by: q.fallback.by, note: q.fallback.note, isMove: q.fallback.option === q.recommended?.option }
              : undefined,
          open: { label: "Answer in chat", to: "chat" },
        };
      }
      // No question written down: the plan's defaults stand unless you say otherwise.
      return {
        reason: "question",
        question: `${story.meta ?? "There’s an open question"} before the build can start. Keep the defaults?`,
        evidence: [],
        move: {
          button: "Keep the defaults",
          answer: "Keep the defaults",
          why: "Approves the plan with the defaults.",
          action: { type: "defaults" },
          says: "Defaults kept. The plan is approved.",
        },
        open: { label: "Answer in chat", to: "chat" },
      };
    }
    case "review": {
      const c = story.checks;
      return {
        reason: "review",
        question: "It passed its checks, but main has moved on since it was built. Rebuild it before it merges?",
        evidence: [
          ...(c
            ? [{ text: `${c.passed} of ${c.total} checks passed`, tone: (c.passed === c.total ? "positive" : "negative") as Evidence["tone"] }]
            : []),
          { text: "Preview ready", tone: "neutral" },
        ],
        move: {
          button: "Rebuild it",
          answer: "Rebuild it",
          why: "Merges main in, runs the checks again and refreshes the preview.",
          action: { type: "approve" },
          says: "Rebuilding on the latest code.",
        },
        open: { label: "Open the preview", to: "story" },
      };
    }
    case "stuck": {
      const why = story.action ? firstSentence(story.action) : "It isn’t being picked up.";
      return {
        reason: "stopped",
        question: `It’s stuck: ${lower(why.replace(/\.$/, ""))}. Try again?`,
        evidence: [],
        move: {
          button: "Try again",
          answer: "Try again",
          why: "Restarts it and watches the run.",
          action: { type: "restart" },
          says: "Restarting it.",
        },
        open: { label: "Open the story", to: "story" },
      };
    }
    case "planning":
      return {
        reason: "plan",
        question: "The plan is ready. Start building?",
        evidence: [],
        move: {
          button: "Approve the plan",
          answer: "Approve the plan",
          why: story.action ? firstSentence(story.action) : "Building starts within a minute.",
          action: { type: "approve" },
          says: "Approved. Building starts within a minute.",
        },
        open: { label: "Read the plan", to: "story" },
      };
    case "triage":
      return {
        reason: "new",
        question: "This one is new and not planned yet. Is it worth planning?",
        evidence: [],
        move: {
          button: "Plan it",
          answer: "Plan it",
          why: "A plan is drafted for you to approve.",
          action: { type: "plan" },
          says: "Moved to planning.",
        },
        open: { label: "Open the story", to: "story" },
      };
    case "next":
      return {
        reason: "next",
        question: "No step applies to this one. What should happen next?",
        evidence: story.meta ? [{ text: story.meta, tone: "neutral" }] : [],
        move: {
          button: "Move it to planning",
          answer: "Move it to planning",
          why: "It’s picked up again.",
          action: { type: "plan" },
          says: "Moved to planning.",
        },
        open: { label: "Open the story", to: "story" },
      };
  }
}

/** The kinds of need, in the queue's order, as the See all panel names them. */
export const KINDS: { kind: NeedKind; label: string }[] = [
  { kind: "stuck", label: "Need a fix" },
  { kind: "review", label: "Awaiting review" },
  { kind: "decision", label: "Decisions" },
  { kind: "planning", label: "Plans to approve" },
  { kind: "triage", label: "New stories" },
  { kind: "next", label: "What next" },
];
