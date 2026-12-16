import { MODES_ON } from "@/components/mode/mode";
import type { StoryItem, ThreadEntry } from "@/types/stories";

// The demo story (Shubham, 2 Dec: "build one dummy story where you can show all of the things at a time … from start to
// end"). hq-100 opens as a story nothing has happened on yet, every visit, and goes through everything a story can, one
// step at a time, with the page's own actions: the chat and the right side (Status, Decisions, Pages, Preview, Pull
// request, Files, History) change together, as they do on any story. The strip at the top of the chat (JourneyDemo)
// says what comes next and where to look; its Play does the same as the page's own button, and pressing that button
// instead moves the strip on too. Front end only, like the rest of the sample.

export const DEMO_ID = 100;

/** The story as it was imported from Jira, with two screens attached. Owned by the viewer, so it's "your story". */
export const DEMO_STORY: StoryItem = {
  id: DEMO_ID,
  title: "Remind me before an event starts",
  status: "new",
  owner: "J",
  updated: "just now",
  updatedMinutes: 0,
  importedFrom: { tool: "Jira", key: "WEP-214" },
  why: "People RSVP and then forget: in last month’s numbers, a third of no-shows said they didn’t remember the event.",
  detail: [
    "When someone RSVPs Going, WePop reminds them before the event starts: a push notification on the phone, and a card on Home in the app and on the web.",
    "## The reminder",
    "- Its title is the event’s name. The line under it says when and where: “Tonight at 7 · Blue Tokai, Bandra”.",
    "- Tapping it opens the event page.",
    "- One reminder per event. Never for events you said Maybe or Not going to.",
    "## Settings",
    "- Settings → Notifications gets an “Event reminders” switch, on by default.",
    "Follow the attached screens. Out of scope: reminders for hosts, which is its own story.",
  ].join("\n\n"),
  files: ["reminder-notification.png", "reminder-settings.png"],
};

/** The one decision the PM asks before it writes the plan: a full decision card (DESIGN.md, hq-73's shape). */
export const DEMO_QUESTION: Omit<Extract<ThreadEntry, { kind: "question" }>, "id" | "at"> = {
  kind: "question",
  number: 152,
  question: "How early should the reminder come?",
  context:
    "The story says “before it starts” but not how long before. Most WePop events are in the evening, and a third of RSVPs are made on the same day. The phone’s own calendar already reminds people who saved the event there; this is WePop’s own reminder.",
  options: [
    "One hour before, for everyone. One reminder and nothing to set up; anyone who wants none turns reminders off in Settings.",
    "A day before and an hour before. The first helps people plan their evening, the second gets them out of the door, but it’s two notifications for every event.",
    "Each person picks 15 minutes, an hour or a day when they RSVP. The most choice, but it adds a step to RSVP that the attached screens don’t show.",
  ],
  recommended: { option: 0, why: "One reminder covers most of the forgetting, and RSVP stays one tap, as the screens show." },
  fallback: { option: 0, by: "4 Dec" },
  readMore: "Reminder timing",
  other: true,
};

/** The stories that merge into main while this one is under way (they're on the board): each touches what it touches. */
export const DEMO_MERGES = {
  /** Merges while it's in review, and changes the same lines on the event page: compared straight away, so the conflict
   *  card shows while you review (14 Dec, "Rebase to main"). Esha's (the sample's overlay), so she's told on the PR. */
  conflict: { id: 34, clashes: 3 },
  /** Merges while the pull request waits: the PM brings it in by itself. */
  upkeep: { id: 53, clashes: 2 },
  /** Merges later, when GitHub refuses the update. */
  refused: { id: 32 },
};

/** What the demo writes, as a person would. */
export const DEMO_NOTES = {
  spec: "Add to the spec: no reminders in quiet hours, from 10 pm to 8 am. Send it at 8 am instead.",
  duringBuild: "Use the WePop bell on the reminder card, not the calendar icon.",
  screenshots: "Take mobile screenshots of the reminder",
  change: "Say how long until it starts, “Starts in 1 hour”, rather than the clock time.",
  aboutMain: "does it clash with main?",
};

export type JourneyChapter = "The story" | "Planning" | "Building" | "In review" | "Pull request" | "A change" | "Main and GitHub" | "Done";

/** What the strip says for one step: what happens (in the words of the page's own button, where there is one), and
 *  where to look while it does, on both sides of the page. `n`: the pull request's number. */
export interface JourneyWords {
  key: string;
  chapter: JourneyChapter;
  label: string | ((n: number) => string);
  look: string | ((n: number) => string);
  /** Can be played while the robots are at work (a note written during the build, Auto switched on mid-build). */
  during?: boolean;
}

const c = DEMO_MERGES.conflict.id;
const u = DEMO_MERGES.upkeep.id;
const r = DEMO_MERGES.refused.id;

/** Every step, in order. */
const ALL_STEPS: JourneyWords[] = [
  {
    key: "details",
    chapter: "The story",
    label: "Open the story’s details",
    look: "The title opens everything that was written: the why, the rules, the two screens, and the link back to Jira WEP-214.",
  },
  {
    key: "plan",
    chapter: "The story",
    label: "Write the plan (the welcome’s first step)",
    look: "Chat: your note, passed to Asker. Right: Pages opens while the specification page is written. Then the PM stops to ask one thing.",
  },
  {
    key: "readmore",
    chapter: "Planning",
    label: "Read more in the plan",
    look: "The decision card has what it found, three options, the one it recommends and why, and what happens with no answer. Its link opens Pages on the right, where the spec waits on your answer.",
  },
  {
    key: "answer",
    chapter: "Planning",
    label: "Answer A, the recommended option",
    look: "Chat: the answer stays on the card. Right: Decisions keeps it for good; Pages updates the spec, then writes the engineering page. The plan is ready.",
  },
  {
    key: "spec",
    chapter: "Planning",
    label: "Ask for a change to the spec",
    look: "A note in planning edits the plan, never code. Right: Pages opens while the specification page is edited, then says “Edited with your note”.",
  },
  {
    key: "handoff",
    chapter: "Planning",
    label: "Send to someone: Skye approves the plan",
    look: "The message box gives way to “With Skye Rao · paused for you”. Status says it’s Skye’s turn, and History has the move.",
  },
  {
    key: "takeback",
    chapter: "Planning",
    label: "Take it back",
    look: "It’s your decision again: the card comes back where the message box was.",
  },
  {
    key: "approve",
    chapter: "Planning",
    label: "Approve and build",
    look: "Chat: Queued, then Builder starts. Right: Status shows the progress strip and the time left; Preview and Pull request open while it builds. Decisions keeps the approval.",
  },
  {
    key: "note",
    chapter: "Building",
    label: "Write a note while it builds",
    look: "The note waits: the PM passes it to Builder when this round ends. It never changes the build under way. Checker then checks the work against the story.",
    during: true,
  },
  {
    key: "preview",
    chapter: "In review",
    label: "Start the preview (Current)",
    look: "The report folds the build’s phases under it. Right: Preview’s Current part starts, then runs: just what this story changes.",
  },
  {
    key: "shots",
    chapter: "In review",
    label: "Ask for mobile screenshots",
    look: "Chat: three screenshots come back. Right: Preview lists them, and Files keeps them.",
  },
  {
    key: "whole",
    chapter: "In review",
    label: "Start the whole app (Final)",
    look: "Final is the whole app with this story in it, every screen. One machine runs at a time, so Current stops, and a toast says why.",
  },
  {
    key: "save",
    chapter: "In review",
    label: "Save the PM’s report as a decision",
    look: "Any message can be kept as a decision (hover it in the chat). Decisions lists it for good, with who saved it and when.",
  },
  {
    key: "main1",
    chapter: "Pull request",
    label: `Esha’s hq-${c} merges into main while you review`,
    look: `It’s compared straight away, not when you create the pull request: hq-${c} changed the same lines in 3 places. One card says the preview you’re trying isn’t what would ship. Nothing goes to GitHub.`,
  },
  {
    key: "settle",
    chapter: "Pull request",
    label: "Resolve conflict and rebuild",
    look: `Developer keeps both sides and rebuilds, Tester runs every check, hq-${c}’s too. It stays In review: try the preview again, it has both changes now.`,
  },
  {
    key: "createpr",
    chapter: "Pull request",
    label: "Create pull request",
    look: (n) => `Pull request #${n} is created, with Deepak to merge. Esha is told, because it changes lines hq-${c} wrote: the chat and the Pull request box say so.`,
  },
  {
    key: "changes",
    chapter: "A change",
    label: "Ask for a change, with Rebuild on",
    look: (n) => `With Rebuild on, a note is an instruction: the story goes back to Building. Pull request #${n} keeps the version before it until it’s updated.`,
  },
  {
    key: "retry",
    chapter: "A change",
    label: "Try again",
    look: "The build stopped: the preview machine was taken back. Status and Preview say Stopped. Try again starts a new build from the story as it is now.",
  },
  {
    key: "auto",
    chapter: "A change",
    label: "Switch to Auto (the top bar’s control)",
    look: "Auto: the PM takes each step that would wait on you, with its own recommended option. The wash turns blue and orange, and a light runs round the screen.",
    during: true,
  },
  {
    key: "autopr",
    chapter: "A change",
    label: (n) => `The PM updates pull request #${n} on Auto`,
    look: "When the build is checked, the live line says “PM is deciding, on Auto”, then it takes the step. No toast: robots don’t interrupt. Decisions says it was the PM on Auto.",
  },
  {
    key: "manual",
    chapter: "A change",
    label: "Back to Manual",
    look: "Every step waits on you again, and the wash goes back to grey.",
  },
  {
    key: "main2",
    chapter: "Main and GitHub",
    label: `hq-${u} merges: the PM brings it in by itself`,
    look: (n) => `No question and no status change: main is merged in (never a rebase), 2 clashes keep both sides, the checks run again, #${n} is updated. Watch the Pull request box.`,
  },
  {
    key: "ask",
    chapter: "Main and GitHub",
    label: "Ask “does it clash with main?”",
    look: (n) => `The PM answers from the facts: up to date, nothing clashing, and #${n} on GitHub has this exact version.`,
  },
  {
    key: "refused",
    chapter: "Main and GitHub",
    label: `hq-${r} merges, and GitHub refuses the update`,
    look: "The work here is up to date, but GitHub said no. It’s stuck, never shown as ready: the card, Status and the Pull request box all say so.",
  },
  {
    key: "reconnect",
    chapter: "Main and GitHub",
    label: "Reconnect GitHub",
    look: (n) => `The 2 saved updates go to GitHub straight away, and #${n} is with Deepak to merge again.`,
  },
  {
    key: "merged",
    chapter: "Done",
    label: (n) => `Deepak merges #${n} on GitHub`,
    look: "Robots never merge: the one person with GitHub access does. Done, merged into main: Status, Decisions, Pull request and History all end there.",
  },
];

/** Without Manual | Auto (mode.ts, MODES_ON): no switching steps, and the pull request is updated by you, as on Manual. */
export const JOURNEY: JourneyWords[] = MODES_ON
  ? ALL_STEPS
  : ALL_STEPS.filter((w) => w.key !== "auto" && w.key !== "manual").map((w) =>
      w.key === "autopr"
        ? { ...w, label: (n: number) => `Update pull request #${n}`, look: (n: number) => `The new build is checked. Update #${n} from the card, and it goes back to Deepak to merge.` }
        : w,
    );

/** What a step's words say for this story's pull request. */
export const say = (w: string | ((n: number) => string), n: number) => (typeof w === "function" ? w(n) : w);
