import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Tooltip } from "radix-ui";
import { ArrowDown, ArrowLeft, ChevronLeft, ChevronRight, FileText, Link as LinkIcon } from "lucide-react";
import type { NeedKind, Person, StoryStatus } from "@/types/dashboard";
import type { ActivityItem, AskCard, AskRefusal, Author, Decision, Device, FileRef, LiveState, MainState, PhaseKey, PrMerge, PreviewActions, PullRequest, RunPhase, Segment, StoryItem, StoryNavItem, StoryPageData, ThreadEntry } from "@/types/stories";
import { BTN_SECONDARY, ICON_BTN, TAP, TAP_AREA } from "./controls";
import { sortQueue, storyRef } from "@/components/dashboard/format";
import { Tip } from "./Tip";
import { Toast } from "@/components/dashboard/Toast";
import { PersonAvatar } from "@/components/dashboard/PersonAvatar";
import { anyWorking, buildActivity, DEVICE_NAME, livePreview, mainDetail, PR_DETAIL, restoreActivity, taskFor, type Task } from "./activity";
import { CodeRows, codeRowsOf, codeSignal } from "./StoryActivity";
import { DEMO_ID, DEMO_MERGES, DEMO_NOTES, DEMO_QUESTION, JOURNEY, say as words } from "./journey";
import { JourneyDemo } from "./JourneyDemo";
import { ActivitySummary } from "./ActivitySummary";
import chat from "./chat.module.css";
import { CancelStoryDialog } from "./CancelStoryDialog";
import { findCreated } from "./created";
import { LIVE_WORDS } from "./LiveLine";
import { PHASE_LABEL } from "./phases";
import { PreviewRow } from "./PreviewControl";
import { columnLabel, prStage, statusMoves, type StatusMove } from "./stage";
import { DecisionDock } from "./DecisionDock";
import { MainDemo, type MainDemoStep } from "./MainDemo";
import { addNotice, type Notice } from "@/components/notifications/data";
import { NoticeRow } from "@/components/notifications/Notifications";
import { MORE_BUTTON_ID, StatusBadge, StatusMenu } from "./StatusMenu";
import { ownerOf, useStoryOwners } from "./owners";
import { COMPOSER_FILES_ID, COMPOSER_INPUT_ID, StoryComposer } from "./StoryComposer";
import { markStorySeen, markWelcomedThisSession, seenAnyStory, StoryVisitWelcome, StoryWelcome, welcomedThisSession, type WelcomeStep } from "./StoryWelcome";
import { chatPlaceOf, putChatAt, readChatPlace, saveChatPlace } from "./chatPlace";
import { ActivityCorner } from "./ActivityCorner";
import { StoryRail } from "./StoryRail";
import { PullRequestBox, type PrState, type SetPrState } from "./PullRequestBox";
import { StoryDetails, storyCardFor, type StoryBrief } from "./StoryDetails";
import { StatusPicker, type Turn } from "./StatusPicker";
import { robotOf, STALL_MINUTES, type RobotRun } from "./estimate";
import { pickMode, setMode, setStoryMode, useStoryMode } from "@/components/mode/mode";
import { AUTO_BEAT_MS, AUTO_BY, autoMove, gateId, gateOf, type AutoChange, type AutoLine } from "./auto";
import { addDecision, clearDecisions, decisionsFrom, plainText, removeDecision, useSavedDecisions } from "./decisions";
import { StoryDecisions } from "./StoryDecisions";
import { HistoryList } from "./StoryHistory";
import { openForJob, openSection, PanelSection } from "./PanelSection";
import { PanelTabs, type PanelTab } from "./PanelTabs";
import { useIsWide } from "./hooks";
import type { ChatFile } from "./StoryMore";
import { writeMs } from "./stream";
import { StoryThread } from "./StoryThread";
import { StoryTour } from "./StoryTour";
import { ago, TeammateBanner, type TeammateChange } from "./TeammateBanner";
import { TeammateDemo, type TeammateMove } from "./TeammateDemo";
import { useToastQueue } from "./toasts";
import { AGENT, buildFacts, buildThread, personFor, prNumberFor, titleOnlyAsk } from "./thread";

interface State {
  status: StoryStatus;
  need?: NeedKind;
  waitingOn?: string;
}

const isYours = (s: State) => Boolean(s.need) && (s.waitingOn ?? "You") === "You";

/** What the robots are doing when nothing is happening on this page right now (the statuses guide, §2–6).
 *  `run`: the build under way that the board shows (its phase and start), so both say the same words and time. */
/** "2:14 PM": when a quiet robot last did anything, a time that stays true while the page stays open. */
const clockTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function restingLive(s: State, run?: { phase: PhaseKey; since?: number; heard?: number; stalled?: boolean }, ship?: { pr: string; merger: string; merge?: PrMerge }): LiveState | null {
  if (s.status === "cancelled") return { kind: "quiet", text: "Cancelled. Nothing more will happen." };
  if (s.status === "done")
    return { kind: "quiet", text: ship?.pr === "merged" ? "Done · merged into main" : ship?.pr === "closed" ? "Closed · the pull request wasn’t merged" : "Done · nothing to merge" };
  // The pull request waits on the one person with GitHub access; nobody here has to act.
  // A refused update is stuck: the card says so, never "with the person who merges" (hq-35, 25 Nov).
  if (s.status === "pull_request" && ship?.merge === "blocked") return null;
  if (s.status === "pull_request" && !s.need) return { kind: "quiet", text: `With ${ship?.merger ?? "the person who merges"} to check and merge on GitHub` };
  if (s.need === "stuck" || isYours(s)) return null; // the card says what's needed
  if (s.need) return { kind: "waiting", text: `Waiting on ${s.waitingOn}` };
  if (s.status === "in_progress") {
    const phase = run?.phase ?? "implement";
    // Gone quiet (20 Nov notes): a line that waits, never a robot at work, which is what hid a failed run for an hour.
    if (run?.stalled && run.heard) return { kind: "waiting", text: `No word from ${robotOf(phase)} since ${clockTime(run.heard)}. Restart it under Status.` };
    return { kind: "working", label: LIVE_WORDS[phase], phase, since: run?.since };
  }
  // In review, the check has already passed: the work waits for a person, nobody is working on it.
  if (s.status === "in_review") return { kind: "quiet", text: "Checked · waiting for review" };
  // Planning with nothing to read: moved back by a person, and a plan is only written in answer to a note.
  if (s.status === "planning") return { kind: "quiet", text: "Back in planning. Say in a note what should change." };
  if (s.status === "approved") return { kind: "quiet", text: "Queued · Builder picks it up next" };
  // New is not a plan being written.
  return { kind: "quiet", text: "Nothing has been planned yet" };
}

/** What an approval has under way on this page: waiting to be picked up, then the build, then the second
 *  agent's check. While the agent holds the build or the check, the status menu is locked. */
type Job = "starting" | "building" | "verifying";

/** The message box and what takes its place: in, a fade and a 6 px rise over 200 ms; out, a fade over 120 ms
 *  (DESIGN.md §3.7: exits are faster). Under reduced motion, a fade only. */
const SWAP = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.2, 0, 0, 1] } },
  exit: { opacity: 0, transition: { duration: 0.12, ease: [0.4, 0, 1, 1] } },
} as const;
const SWAP_FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
} as const;

const SUGGESTIONS: Partial<Record<NeedKind | "working", string[]>> = {
  review: ["Take mobile screenshots", "Start the preview on mobile", "What changed since last time?"],
  planning: ["Show me the markup", "Add a note to the spec", "Explain the plan simply"],
  next: ["Build the next step", "What’s left to do?"],
  decision: ["Which would you pick, and why?"],
  working: ["How’s it going?"],
};

// The phases of the build the agent runs after an approval, a restart or a change request (front end only),
// with how long each takes here. They show one at a time while it works, then fold under its reply. There's no
// "writing a reply" phase: the report writes itself into the chat (Shubham, 27 Nov).
const BUILD_PHASES: RunPhase[] = [
  { key: "plan", ms: 2400 }, // makes the story's branch and reads the plan
  { key: "implement", ms: 3600 },
  { key: "ui-check", ms: 2400 }, // opens the running app and looks at the screens
  { key: "review", ms: 2400 }, // runs every check and reviews its own work
  { key: "verify", ms: 2600 }, // a second agent, not the builder, checks it against the story
];

/** How long something that just finished stays on top of the activity column before it goes down. */
const SETTLE_MS = 1500;

/** Desktop: the chat's reading column, Ask PM's (Shubham, 25 Nov: the story chat and the PM chat are the same thing, so
 *  they share one design language). The card fills the screen at any width; the conversation stays a readable 720 px
 *  column in it, its words at 15/24 (DESIGN.md §3.2, about 70 characters a line). The status row and the thread use
 *  it, so they line up. */
const COLUMN = "md:mx-auto md:w-full md:max-w-reading md:px-6";
/** The message box and the decision over it: 24 px wider each side than the words, as Ask's box is. */
const BOX_COLUMN = "md:mx-auto md:w-full md:max-w-3xl md:px-6";

/** A step taken on Auto (auto.ts). `asked`: you pressed "Let the PM go ahead" on a step that was waiting, so a toast
 *  with Undo follows, as for any action of yours. Otherwise the PM took it by itself, and robot events never toast
 *  (DESIGN.md §6.5). */
type AutoRun = { asked: boolean };

let seq = 0;
const nextId = (p: string) => `${p}-${Date.now()}-${(seq += 1)}`;

/** What one of the robot's replies carries: its words or its report, the files it made, the run behind it. */
type Reply = Pick<Extract<ThreadEntry, { kind: "message" }>, "text" | "report" | "files" | "run">;

/** A note about main or the pull request on built work ("does it clash with main?", "update the pr", "merge main
 *  in"): answered with where it stands, and an update started if main moved on. Never "move it back to Approved":
 *  bringing in main is upkeep, not a change to what the story does (hq-35, 17–25 Nov). */
const ABOUT_MAIN = /\b(merge|rebase|conflicts?|clash(es)?|up to date|out of date|behind main|latest main|from main|with main|the pr|pull request)\b/i;

const refsOf = (ids: number[]) => ids.map((id) => `hq-${id}`).join(", ");

/** What a ⋯ menu move does, for the reason it was refused: "Couldn’t cancel it: …". */
const MOVE_VERB: Record<StatusMove, string> = {
  planning: "move it to Planning",
  approved: "start the build",
  pull_request: "create the pull request",
  close: "close the pull request",
  done: "mark it Done",
  cancelled: "cancel it",
};

/** When a teammate changes the story under you, what that means for what you had open. */
const ON_HOLD: Partial<Record<NeedKind, string>> = {
  review: "Your review is on hold.",
  planning: "Your approval isn’t needed now.",
  decision: "Your answers are on hold.",
  triage: "Your decision isn’t needed now.",
  next: "Your next step is on hold.",
  stuck: "Your restart isn’t needed now.",
};

const firstName = (p: Person) => p.name.split(" ")[0];

/** What a teammate is sent a story to do, by the decision it was waiting on (Shubham, 26 Nov: "Send to someone"). */
const HANDOFF: Partial<Record<NeedKind, { to: string; until: string }>> = {
  planning: { to: "approve the plan", until: "approves the plan" },
  review: { to: "review it", until: "reviews it" },
};

/** The island for /stories/hq-N: renders only in the browser, so created stories can be read from storage. */
export function StoryPage({ data }: { data: StoryPageData }) {
  // The demo story starts fresh on every visit (journey.ts): nothing saved from the last run (cleared before the page
  // reads it, so nothing flashes), and on Manual, since on Auto the PM would take the steps the demo shows you taking.
  const demo = data.storyId === DEMO_ID;
  useState(() => {
    if (demo) clearDecisions(DEMO_ID);
  });
  useEffect(() => {
    if (demo) resetJourney(DEMO_ID);
  }, [demo]);
  const story = data.story ?? findCreated(data.storyId);
  if (!story) {
    return (
      <main id="main" className="mx-auto w-full max-w-content px-4 pt-16 text-center md:px-8">
        <p className="text-base font-semibold">There’s no story {storyRef(data.storyId)}</p>
        <p className="mt-1 text-sm text-muted-foreground">It may have been created in another browser, or the link is wrong.</p>
        <a href="/stories" className={`${BTN_SECONDARY} mt-5`}>
          Back to stories
        </a>
      </main>
    );
  }
  return <StoryView story={story} data={data} />;
}

/** The demo story's leftovers from a last run: its saved decisions, its own mode, and Auto. */
function resetJourney(storyId: number) {
  clearDecisions(storyId);
  setStoryMode(storyId, null);
  setMode("manual");
}

function StoryView({ story, data }: { story: StoryItem; data: StoryPageData }) {
  const initial = data.thread ?? buildThread(story, data.people, data.viewer, data.story === null && !story.createdAt ? "Earlier" : undefined);
  const [entries, setEntries] = useState<ThreadEntry[]>(initial.entries);
  const [activity, setActivity] = useState<ActivityItem[]>(() => buildActivity(story, initial.facts, Date.now()));
  const [state, setState] = useState<State>({ status: story.status, need: story.need, waitingOn: story.waitingOn });
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState<LiveState | null>(null);
  const reduce = useReducedMotion();
  const [rebuild, setRebuild] = useState(false);
  // The activity's corner card (768–1023 px), open.
  const [cornerOpen, setCornerOpen] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  // The story's pull request: the agent opens it once the work passes its check; a person merges it.
  const [pr, setPr] = useState(initial.facts.pullRequest.state);
  const [prNo, setPrNo] = useState(() => story.pr?.number ?? prNumberFor(story.id));
  // While it waits to be merged: what's happening to the pull request (the sample's state until this page moves it).
  const [prMerge, setPrMerge] = useState<PrMerge | undefined>(story.pr?.merge);
  // The pull request's own box (Shubham, 30 Nov, from the live product): an open one can be a draft, and its state is
  // confirmed by a person, with when. Until someone confirms it here, that's read from the thread's last line about it.
  const [prDraft, setPrDraft] = useState(false);
  const [prConfirm, setPrConfirm] = useState<{ at: string; by?: string } | null>(null);
  const [unsent, setUnsent] = useState(story.pr?.unsent ?? 0);
  // Where the branch stands against main; the PM brings main in by itself when another story merges.
  const [main, setMain] = useState<MainState>(story.main ?? { behind: [], checked: "5m ago" });
  const updatingMain = useRef(false);
  // Main and this story conflict, and the card that says so is open. "pr": found when you created the pull request
  // (27 Nov). "review": another story merged while this one was in review, and it was compared straight away (14 Dec).
  const [pushConflict, setPushConflict] = useState<false | "review" | "pr">(false);
  // Another story's lines this one changed when a conflict was settled ("Rebase to main", 14 Dec): when the pull
  // request is created, that story's owner is told.
  const [touched, setTouched] = useState<{ ids: number[]; n: number } | null>(null);
  // hq-26's demo: the notice the other story's owner (Skye) got, shown under the strip.
  const [toldNotice, setToldNotice] = useState<Notice | null>(null);
  // A question about main open in the chat (main removed something this story needs), and a rebuild that brings
  // main in along with the change, so "Latest main" turns up to date when the build ends.
  const [mainQuestion, setMainQuestion] = useState<string | null>(null);
  const mainWithBuild = useRef(false);
  // hq-35's demo: how far through its steps (it replays the live story's 24–25 Nov, handled the new way).
  const [demoAt, setDemoAt] = useState(0);
  // Which waiting decision you chose to write about first ("Ask something first", "Ask for changes"): the message box is
  // back for that one; a new decision docks again.
  const [writingFor, setWritingFor] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  // Notes written while the agent holds a build: read after the round, never mid-build.
  const notesDuringJob = useRef(0);
  // Toasts for the result of your own action, one at a time; the rest wait (DESIGN.md §6.5).
  const { toast, show: showToast, dismiss: dismissToast, dropUndo } = useToastQueue();
  const scrollRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const firstScroll = useRef(true);
  // Until when (epoch ms) the chat doesn't follow the bottom: a jump up to an older message ("See in chat", "See what
  // changed") starts while the chat still counts as at the bottom, and following it would pull the chat straight back.
  const holdScroll = useRef(0);
  // The one screen-reader line for the activity column: finishes, a preview running or stopped, the build's end.
  const [said, setSaid] = useState("");
  // A preview's start timer, by item id; written only in handlers.
  const previewTimers = useRef(new Map<string, number>());
  // Teammates on the same story. Until the CraftHQ API sends presence and changes, `?demo=teammate` plays them.
  const [demo] = useState(() => new URLSearchParams(window.location.search).get("demo") === "teammate");
  const [present, setPresent] = useState(false);
  // A teammate's change this page has caught up with: a banner until you've seen it.
  const [banner, setBanner] = useState<TeammateChange | null>(null);
  // A teammate's change made elsewhere that this page hasn't heard of yet: the next move you make is refused.
  const [pending, setPending] = useState<{ to: TeammateMove; at: number } | null>(null);
  // Why the last button you pressed did nothing, shown in place on the decision card.
  const [refusal, setRefusal] = useState<string | null>(null);
  // The chat line "See what changed" points at, tinted for a moment.
  const [highlight, setHighlight] = useState<string | undefined>(undefined);
  // Cancel story was chosen while a robot is building: it asks first (DESIGN.md §6.11).
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Story details: the whole story as it was written, to read (Shubham, 26 Nov).
  const [detailsOpen, setDetailsOpen] = useState(false);
  // hq-100's demo (journey.ts): which of its steps happened with the page's own controls, which it played itself.
  const journey = story.id === DEMO_ID;
  const [seen, setSeen] = useState<{ details?: boolean; readMore?: boolean; preview?: boolean; app?: boolean }>({});
  const [played, setPlayed] = useState<string[]>([]);
  const mark = (k: keyof typeof seen) => {
    if (journey) setSeen((x) => (x[k] ? x : { ...x, [k]: true }));
  };
  const openDetails = () => {
    setDetailsOpen(true);
    mark("details");
  };
  // "Add details" in the welcome: the empty box asks for them in its own words until the chat starts.
  const [detailsAsked, setDetailsAsked] = useState(false);
  // The first time this person opens a story at all, if it already has a conversation, the PM's welcome says what it is
  // and what it needs from them, then hands over to the chat. Once per person, kept in this browser (Shubham, 14 Dec:
  // "only the 1st time user will see this"; it was once per story from 30 Nov): every other story, and every return
  // visit, opens straight on the chat where they left it (chatPlace.ts). ?welcome shows it again. A story nothing has
  // happened on has its own welcome, and ?tour wants the page itself. The page tour (StoryTour) doesn't follow a welcome
  // in the same browser session, so the two never stack: the welcome did the introducing.
  const [look] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const fresh = story.status === "new" && !story.need && !data.thread;
    const first = !fresh && !q.has("tour") && (q.has("welcome") || !seenAnyStory());
    return { first, tourHeld: !q.has("tour") && (first || welcomedThisSession(story.id)) };
  });
  const [visit, setVisit] = useState(look.first);
  // Seen once it's been shown and left, or once the story's own first welcome is on screen.
  useEffect(() => {
    if (!visit) markStorySeen(story.id);
  }, [visit, story.id]);
  useEffect(() => {
    if (look.first) markWelcomedThisSession(story.id);
  }, [look.first, story.id]);
  // Where the chat opens when a welcome hands over: read once, as the chat appears.
  const openTo = useRef<"latest" | "start" | null>(null);
  // The right-hand side's tab (Shubham, 26 Nov), from ?tab= so a link opens the same one; Status when there's none.
  const [tab, setTab] = useState<PanelTab>(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    // ?tab=work: the Output tab's name until 27 Nov, so an older link still opens it. ?tab=story (no Story tab since
    // 27 Nov) opens Status.
    if (t === "work") return "output";
    return t === "output" || t === "history" ? t : "status";
  });
  // From 1024 px the tabs sit in a card beside the chat; below it they open from the header's corner icon (tablets) or
  // the fold under the header (phones), so only one set is mounted where it shows.
  const wide = useIsWide();
  // Decisions people saved here (messages saved as decisions, and changes), kept in this browser until there's an API.
  const savedDecisions = useSavedDecisions(story.id);
  // Sent to a teammate from the decision card: the story waits on them and is paused for you (Shubham, 26 Nov).
  // Read against the state, so Undo (which puts the state back) ends it too.
  const [handoff, setHandoff] = useState<{ name: string; initials: string; need: NeedKind } | null>(null);
  const handedTo = handoff && state.need === handoff.need && state.waitingOn === handoff.name ? handoff : null;
  const handedFirst = handedTo?.name.split(" ")[0] ?? "";
  // ---- Auto (Shubham, 30 Nov): the PM takes each step that would wait on you, with its own recommended option, and
  // carries on (the rules are in auto.ts). It applies from a story's next step: whatever was already waiting when Auto
  // came on, or when this page opened, stays with you until you let the PM go ahead. A story created after Auto came
  // on starts on Auto. ----
  const { auto, since: autoSince } = useStoryMode(story.id);
  // Auto tried a stopped build again once; a second stop is a person's.
  const [autoRetried, setAutoRetried] = useState(false);
  const gate = handedTo
    ? null
    : gateOf({
        status: state.status,
        need: state.need,
        yours: isYours(state),
        blocked: prMerge === "blocked",
        conflict: Boolean(pushConflict),
        inReview: pushConflict === "review",
        question: entries.find((e): e is Extract<ThreadEntry, { kind: "question" }> => e.kind === "question" && !e.answer),
        aboutMain: mainQuestion !== null,
        prOpen: pr === "open",
        prNo,
        retried: autoRetried,
      });
  const gateNow = gate ? gateId(gate) : null;
  const autoPlan = gate ? autoMove(gate) : null;
  // The step on screen, and whether it stays with you: it was here before Auto was, or before this page opened.
  const [gateSeen, setGateSeen] = useState<{ id: string | null; stays: boolean; opened: boolean }>({ id: null, stays: false, opened: false });
  if (gateSeen.id !== gateNow || !gateSeen.opened) {
    const startedOnAuto = auto && autoSince > 0 && (story.createdAt ?? 0) > autoSince;
    setGateSeen({ id: gateNow, stays: gateNow !== null && (!auto || (!gateSeen.opened && !startedOnAuto)), opened: true });
  } else if (gateNow !== null && !auto && !gateSeen.stays) {
    setGateSeen({ ...gateSeen, stays: true });
  }
  const gateStays = gateSeen.id === gateNow && gateSeen.stays;
  // The PM is about to take this step itself: no decision card; the live line says so, then it acts. Not while a
  // teammate's change is on its way (the step would be refused, as a button of yours would).
  const autoGoes = auto && autoPlan !== null && "go" in autoPlan && gateSeen.opened && gateSeen.id === gateNow && !gateSeen.stays && !pending;
  // The mode as it is when work that started earlier finishes (a plan, a build): what its report says comes next.
  const autoOn = useRef(auto);
  useEffect(() => {
    autoOn.current = auto;
  });

  const me: Author = { kind: "person", name: data.viewer.name, initials: data.viewer.initials };
  const [openedAt] = useState(() => Date.now());
  const owners = useStoryOwners();
  const ownerInitials = ownerOf(story, owners);
  const owner = ownerInitials ? personFor(ownerInitials, data.people, data.viewer) : undefined;
  const ownerName = owner?.kind === "person" ? owner.name : undefined;
  // The teammate in the demo: the story's owner when that isn't you, else the first teammate.
  const teammate = data.people.find((p) => p.initials === ownerInitials && p.id !== data.viewer.id) ?? data.people.find((p) => p.id !== data.viewer.id);
  const mateName = teammate?.name ?? "A teammate";
  const mateFirst = mateName.split(" ")[0];
  // The one person with GitHub access, who checks and merges every pull request (Shubham, 26 Nov).
  const merger = data.people.find((p) => p.initials === data.merger);
  const mergerName = merger ? (merger.id === data.viewer.id ? "you" : merger.name) : "the person who merges";
  const mergerFirst = merger ? (merger.id === data.viewer.id ? "you" : firstName(merger)) : "the person who merges";
  // Who owns another story, by first name, when it isn't you ("Skye"): told when this story changes that story's lines.
  const ownerFirstOf = (id: number) => {
    const initials = data.stories.find((x) => x.id === id)?.owner;
    const p = initials ? data.people.find((x) => x.initials === initials) : undefined;
    return p && p.id !== data.viewer.id ? firstName(p) : undefined;
  };
  const ownersOf = (ids: number[]) => [...new Set(ids.map(ownerFirstOf).filter((x): x is string => Boolean(x)))].join(" and ");
  // While it waits to be merged: the sample's state (a story merged first, main moved on) until this page changes it.
  const prNow: PullRequest | undefined = state.status === "pull_request" ? { state: "open", number: prNo, merge: prMerge ?? "ready", conflictWith: story.pr?.conflictWith } : undefined;
  // The status row at the top of the chat: the status and what's under way (the status menu), a dot, and whose
  // turn it is when nobody's working. A status says what was asked for; the detail says what's running.
  // The board's run on this story (StoryItem.live), until this page changes the status: same words, same start.
  // `heard` and `quiet`: when the robot last did anything and how long ago that was, when the sample says (a stalled run).
  const quiet = story.live?.quietMinutes;
  const seed =
    story.live && !changed
      ? {
          phase: story.live.phase,
          since: story.live.startedAt ?? openedAt - (story.live.minutesAgo ?? 0) * 60_000,
          heard: quiet === undefined ? undefined : openedAt - quiet * 60_000,
          quiet,
          stalled: (quiet ?? 0) >= STALL_MINUTES,
        }
      : undefined;
  const live: LiveState | null = busy ?? (autoGoes ? { kind: "working", label: "PM is deciding, on Auto" } : restingLive(state, seed, { pr, merger: mergerFirst, merge: prNow?.merge }));
  const working = live?.kind === "working" || live?.kind === "thinking" || live?.kind === "writing";
  // The robot's one current phase, by its name: the same words as the chat's live line and the board.
  const phase = live?.kind === "working" ? live.phase : undefined;
  const status: { dot: string; detail?: string; turn?: string } = (() => {
    // Green only for merged (DESIGN.md §3.1); closed without merging, or done with nothing to merge, is quiet.
    if (state.status === "done") return { dot: pr === "merged" ? "bg-success" : "bg-muted-foreground", detail: pr === "closed" ? "Not merged" : undefined };
    if (state.status === "cancelled") return { dot: "bg-muted-foreground" };
    if (job === "starting") return { dot: "bg-muted-foreground", detail: "Queued" };
    if (phase) return { dot: "bg-foreground", detail: LIVE_WORDS[phase] };
    if (job === "building") return { dot: "bg-foreground", detail: "Building" };
    if (job === "verifying") return { dot: "bg-foreground", detail: "Verifying" };
    if (autoGoes) return { dot: "bg-foreground", detail: "PM is deciding" };
    if (state.need === "stuck") return { dot: "bg-danger", detail: "Stopped" };
    // The robots at work on a story that's yours (resolving a conflict, comparing with main): what they're doing first.
    if (busy?.kind === "working" && isYours(state)) return { dot: "bg-foreground", detail: busy.label };
    if (isYours(state)) return { dot: "bg-warning", turn: "Waiting on you" };
    if (state.need) return { dot: "bg-muted-foreground", turn: `Waiting on ${state.waitingOn}` };
    if (state.status === "approved") return { dot: "bg-muted-foreground", detail: "Queued" };
    if (state.status === "in_progress" && seed?.stalled) return { dot: "bg-warning", detail: "Stalled" };
    if (state.status === "in_progress") return { dot: "bg-foreground", detail: "Building" };
    // A robot job started here with no build phase (sending to GitHub, bringing in main): say what it is.
    if (busy?.kind === "working") return { dot: "bg-foreground", detail: busy.label };
    if (prNow) {
      const stage = prStage(prNow);
      if (stage.tone === "stuck") return { dot: "bg-danger", detail: stage.text };
      // A draft isn't with the person who merges yet.
      if (prDraft && stage.tone !== "agent") return { dot: "bg-muted-foreground", detail: `PR #${prNo} · Draft` };
      return { dot: stage.tone === "agent" ? "bg-foreground" : "bg-muted-foreground", detail: stage.text, turn: stage.tone === "agent" ? undefined : `With ${mergerFirst}` };
    }
    return { dot: state.status === "planning" && busy ? "bg-foreground" : "bg-muted-foreground" };
  })();
  const locked =
    job === "building"
      ? "Builder is building; you can change this when it finishes."
      : job === "verifying"
        ? "Checker is verifying; you can change this when it finishes."
        : handedTo
          ? `It’s with ${handedTo.name}; take it back to change it.`
          : // Any other robot job (bringing in main, sending to GitHub, comparing with main): a move or "Update PR" now
            // would stop it halfway (2 Dec: "Update PR" pressed while the PM brought in main left the story stuck).
            busy?.kind === "working"
            ? "You can change this when the robots finish this round."
            : undefined;
  // Once the stage moves, the facts follow it, but the story's own checks count stays.
  const moved = buildFacts({ ...story, ...state }, ownerName);
  const facts = !changed
    ? initial.facts
    : { ...moved, checks: moved.checks.state === "passed" && initial.facts.checks.state === "passed" ? initial.facts.checks : moved.checks };
  // Previous and Next in ⋯ (Shubham, 26 Nov: no stories list beside the chat). They go through the stories that need
  // you, in the order the dashboard lists them under Mine, round to the start, so you can work through them one after
  // another. A story that doesn't need you starts from the top of that list. When none needs you: the stories in order.
  const forYou = (s: StoryNavItem) => s.need === "stuck" || (Boolean(s.need) && (s.waitingOn ?? "You") === "You");
  const mine = sortQueue(data.queue.filter(forYou), "group");
  const smart = mine.some((s) => s.id !== story.id);
  const at = data.queue.findIndex((s) => s.id === story.id);
  const here = mine.findIndex((s) => s.id === story.id);
  const prev = smart ? mine.at(here === -1 ? -1 : (here - 1 + mine.length) % mine.length) : at > 0 ? data.queue[at - 1] : undefined;
  const next = smart ? mine[here === -1 ? 0 : (here + 1) % mine.length] : at >= 0 ? data.queue[at + 1] : undefined;

  // Pending agent timers stop when the page goes away.
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  // Newest at the bottom, like a chat: open at the end, and follow new messages unless you've scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !atBottom || Date.now() < holdScroll.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: firstScroll.current ? "auto" : "smooth" });
    firstScroll.current = false;
  }, [entries, busy, atBottom]);
  // A reply writing itself in grows the chat with no new message: keep its newest words in view, as long as you were at
  // the bottom before it grew (scrolled up to read, it stays put, as with new messages). The chat glides down after
  // the words, a little of the way each frame, instead of jumping a line each time one starts (Shubham, 27 Nov: "one
  // line and the second line is coming", smoothly). Scrolling yourself stops the glide at once; under reduced motion
  // it keeps up without gliding.
  useEffect(() => {
    const el = scrollRef.current;
    const content = el?.firstElementChild;
    if (!el || !content) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let height = el.scrollHeight;
    let frame = 0;
    const glide = () => {
      const gap = el.scrollHeight - el.clientHeight - el.scrollTop;
      if (gap <= 0.5) {
        frame = 0;
        return;
      }
      el.scrollTop += Math.max(1, gap * 0.2);
      frame = requestAnimationFrame(glide);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const follow = new ResizeObserver(() => {
      const before = height;
      height = el.scrollHeight;
      if (!(height > before && before - el.scrollTop - el.clientHeight < 80 && Date.now() >= holdScroll.current)) return;
      if (still.matches) el.scrollTop = height;
      else if (!frame) frame = requestAnimationFrame(glide);
    });
    follow.observe(content);
    el.addEventListener("wheel", stop, { passive: true });
    el.addEventListener("touchstart", stop, { passive: true });
    return () => {
      follow.disconnect();
      stop();
      el.removeEventListener("wheel", stop);
      el.removeEventListener("touchstart", stop);
    };
  }, []);

  const later = (ms: number, fn: () => void) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
    return t;
  };
  const stopAgent = () => {
    timers.current.splice(0).forEach((t) => window.clearTimeout(t));
    setBusy(null);
    setJob(null);
    // A main update's steps were among those timers: it's over too, so the next one isn't refused as "already under
    // way", and the pull request isn't left saying it's being updated.
    if (updatingMain.current) {
      updatingMain.current = false;
      setPrMerge((m) => (m === "updating" || m === "checks" || m === "conflict" ? "ready" : m));
    }
  };
  const add = (...more: ThreadEntry[]) => {
    const ts = Date.now();
    setEntries((es) => [...es, ...more.map((e) => ({ ...e, fresh: true, ts }))]);
  };
  /** The robot's reply: it writes itself into the chat word by word, with no "Builder is writing a reply" line first
   *  (Shubham, 27 Nov: the words come straight away). Until its words are out, nothing waits on you yet (no decision
   *  card, no question), and `then` (a second message) waits for it. With reduced motion it's all there at once. */
  const post = (message: Reply, then?: () => void) => {
    add({ kind: "message", id: nextId("agent"), at: "Just now", author: AGENT, ...message });
    setBusy({ kind: "writing" });
    later(reduce ? 0 : writeMs(message), () => (then ? then() : setBusy(null)));
  };
  // The activity log, newest first, in step with the chat. What's under way shows on top; when something
  // finishes (or the stage moves, or a preview starts running) it stays on top for a moment ("settling"), then
  // goes down to the ready list. Its own timer, not later(), so stopping the agent never leaves it stuck on top.
  const settle = (id: string) =>
    window.setTimeout(() => setActivity((a) => a.map((x) => (x.id === id && x.settling ? { ...x, settling: false } : x))), SETTLE_MS);
  const log = (it: Omit<ActivityItem, "id" | "at"> & { id?: string }) => {
    const id = it.id ?? nextId("act");
    const startedAt = it.state === "working" ? Date.now() : it.startedAt;
    const settles = it.state === "done" || it.state === "info";
    const doneAt = settles ? Date.now() : it.doneAt;
    setActivity((a) => [{ at: "Just now", ...it, id, fresh: true, startedAt, doneAt, settling: settles }, ...a]);
    if (settles) settle(id);
  };
  const say = (text: string) => setSaid(text);
  const patch = (id: string, changes: Partial<ActivityItem>) => {
    const settles = changes.state === "done" || changes.run === "on";
    const stamp: Partial<ActivityItem> = settles ? { doneAt: Date.now(), settling: true, at: "Just now" } : {};
    setActivity((a) => a.map((x) => (x.id === id ? { ...x, ...changes, ...stamp } : x)));
    if (settles) settle(id);
  };
  // Approving the plan approves the drafts (an edit stays in the log as it was).
  const settlePlan = () =>
    setActivity((a) =>
      a.map((x) => ((x.kind === "spec" || x.kind === "engineering") && /^(Draft|Writing|Waiting|Updating)/.test(x.detail) ? { ...x, state: "done", detail: "Approved" } : x)),
    );
  // The preview machine: started and stopped from the activity card, timed here. Two previews use it, this story's own
  // and the whole app (Shubham, 27 Nov), and one runs at a time: starting one stops the other.
  const previewTitle = (app: boolean, d: Device) => `${app ? "Whole app" : "Preview"} · ${DEVICE_NAME[d]}`;
  const preview: PreviewActions = {
    start: (id, d) => {
      const it = activity.find((x) => x.id === id);
      const where = d ?? it?.device ?? "web";
      const app = it?.scope === "app";
      mark(app ? "app" : "preview");
      const other = activity.find((x) => x.kind === "preview" && x.id !== id && (x.run === "on" || x.run === "starting"));
      if (other) {
        window.clearTimeout(previewTimers.current.get(other.id));
        previewTimers.current.delete(other.id);
        patch(other.id, { run: "off", detail: "Stopped" });
        if (other.run === "on") showToast(other.scope === "app" ? "The whole app preview stopped: one runs at a time." : "This story’s preview stopped: one runs at a time.");
      }
      patch(id, {
        run: "starting",
        startedAt: Date.now(),
        device: where,
        title: previewTitle(app, where),
        detail: app ? `Starting the whole app on ${where}` : `Starting the preview on ${where}`,
      });
      const t = later(2400, () => {
        previewTimers.current.delete(id);
        patch(id, { run: "on", startedAt: Date.now(), detail: `Running on ${where}` });
        say(app ? `Whole app running on ${where}.` : `Preview running on ${where}.`);
      });
      previewTimers.current.set(id, t);
    },
    stop: (id) => {
      window.clearTimeout(previewTimers.current.get(id));
      previewTimers.current.delete(id);
      const it = activity.find((x) => x.id === id);
      const wasOn = it?.run === "on";
      patch(id, { run: "off", detail: wasOn ? "Stopped" : "Ready to try" });
      if (wasOn) showToast(it?.scope === "app" ? "The whole app preview stopped." : "Preview stopped.");
    },
    device: (id, d) => {
      const it = activity.find((x) => x.id === id);
      if (it?.run === "on" || it?.run === "starting") return;
      patch(id, { device: d, title: previewTitle(it?.scope === "app", d) });
    },
  };
  /** One live preview per story: a new preview or a new build stops the old one. */
  const stopPreviews = (detail: string) => {
    previewTimers.current.forEach((t) => window.clearTimeout(t));
    previewTimers.current.clear();
    setActivity((a) => a.map((x): ActivityItem => (x.kind === "preview" && (x.run === "on" || x.run === "starting") ? { ...x, run: "off", detail } : x)));
  };
  const move = (s: State) => {
    setState(s);
    setChanged(true);
  };
  const focusComposer = () => document.getElementById(COMPOSER_INPUT_ID)?.focus();

  /**
   * An approval, played out (statuses guide §3–4). Approved first: the instruction waits until the agent picks
   * it up and moves it to In progress itself. Then the build ticks through its steps, a second agent (not the
   * builder) checks the work against the story, and the story moves to In review. The pull request is created from
   * there, by a person (Shubham, 26 Nov); a rebuild while one is open updates it, and the story comes back for review.
   */
  const runBuild = (label: string, stageId?: string) => {
    const buildId = nextId("act");
    const shotsId = nextId("act");
    const verifyId = nextId("act");
    const updating = pr === "open";
    const phases = BUILD_PHASES;
    // The demo story's first rebuild after its pull request exists stops at the screen check, as a build does when its
    // preview machine is taken back, so Stopped and Try again can be shown (journey.ts).
    const stops = journey && updating && !entries.some((e) => e.kind === "stage" && e.text.startsWith("Builder stopped"));
    /** The preview machine was taken back mid-build: nothing more runs, and the story waits on a person to try again. */
    const stop = () => {
      stopAgent();
      patch(buildId, { state: "failed", detail: "Stopped: the preview machine was taken back" });
      patch(shotsId, { state: "failed", detail: "Stopped with the build" });
      log({ kind: "preview", title: "Preview · Web", device: "web", state: "failed", detail: "Couldn’t start: the machine was reclaimed" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Builder stopped · the preview machine was taken back before it started" });
      move({ status: "approved", need: "stuck", waitingOn: "You" });
      post({
        report: {
          outcome: "The build stopped. The preview machine was taken back before Builder could look at the screens.",
          means: `Nothing is lost: your change is in the story, and pull request #${prNo} still has the version before it.`,
          next: "Try again for a new build from the story as it is now.",
        },
        run: phases.slice(0, 3),
      });
      say("The build stopped: the preview couldn’t start.");
    };
    const of = phases.length;
    // Where each phase starts, after the pick-up.
    const starts = phases.map((_, i) => phases.slice(0, i).reduce((t, p) => t + p.ms, 0));
    const picked = 1400;
    const end = picked + starts[of - 1] + phases[of - 1].ms;
    let since = 0;
    /** The live line and the status row name this phase, and only this one. */
    const enter = (i: number) => setBusy({ kind: "working", label: LIVE_WORDS[phases[i].key], phase: phases[i].key, step: i + 1, of, since });

    stopPreviews("Stopped for the new build");
    // What failed in the last build (a preview that couldn't start, screens it stopped checking) isn't this build's:
    // it goes, so Preview doesn't say "Couldn’t start" while Builder is building again.
    setActivity((a) => a.filter((x) => !(x.state === "failed" && (x.kind === "screenshots" || (x.kind === "preview" && x.scope !== "app")))));
    // An open pull request keeps the version before this build until someone updates it from the review.
    const openPr = updating ? activity.find((x) => x.kind === "pr")?.id : undefined;
    if (openPr) patch(openPr, { state: "done", detail: "Keeps the version before this until it’s updated" });
    notesDuringJob.current = 0;
    // Approving puts it in Building, queued; a rebuild that's already there doesn't move.
    const from = columnLabel(state.status);
    log({ kind: "stage", title: label, state: "info", detail: "", move: from === "Building" ? undefined : { from, to: "Building" } });
    move({ status: "approved" });
    add({ kind: "stage", id: stageId ?? nextId("stage"), at: "Just now", text: label });
    setJob("starting");
    setBusy({ kind: "waiting", text: "Queued · Builder picks it up next" });

    later(picked, () => {
      since = Date.now();
      setJob("building");
      move({ status: "in_progress" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Builder started building" });
      // Still Building: queued is its first step, so starting isn't a move between columns.
      log({ kind: "stage", title: "Started building", state: "info", detail: "" });
      log({ id: buildId, kind: "build", title: "Build", state: "working", detail: PHASE_LABEL.plan, progress: { done: 0, total: 4 } });
      enter(0);
    });
    // Each phase's own work in the activity column, as it starts.
    const effects: Partial<Record<RunPhase["key"], () => void>> = {
      implement: () => patch(buildId, { progress: { done: 1, total: 4 }, detail: PHASE_LABEL.implement }),
      "ui-check": () => {
        patch(buildId, { progress: { done: 2, total: 4 }, detail: PHASE_LABEL["ui-check"] });
        log({ id: shotsId, kind: "screenshots", title: "Screenshots · Web", device: "web", state: "working", detail: "Looking at the screens" });
        if (stops) later(1800, stop);
      },
      review: () => {
        patch(shotsId, { state: "done", detail: "3 screens checked", count: 3 });
        patch(buildId, { progress: { done: 3, total: 4 }, detail: PHASE_LABEL.review });
      },
      verify: () => {
        patch(buildId, { state: "done", progress: { done: 4, total: 4 }, detail: "Built and reviewed" });
        log({ kind: "checks", title: "Checks", state: "done", detail: initial.facts.checks.state === "passed" ? initial.facts.checks.line : "All 214 checks passed" });
        setJob("verifying");
        log({ id: verifyId, kind: "checks", title: "Independent check", state: "working", detail: "Checker checks it against the story" });
      },
    };
    phases.forEach((p, i) => {
      if (i === 0) return;
      later(picked + starts[i], () => {
        effects[p.key]?.();
        enter(i);
      });
    });
    later(end, () => {
      patch(verifyId, { state: "done", detail: "Passed · does what the story asks" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Verified by Checker · it does what the story asks" });
      // A pull request that's already open keeps the version before this one until someone updates it from the review,
      // as the report says (until 2 Dec this line said it was updated already).
      if (updating) log({ kind: "pr", title: `Pull request #${prNo}`, state: "done", detail: "Has the version before this · update it from the review" });
      log({ kind: "preview", title: "Preview · Web", device: "web", run: "off", state: "done", detail: "Ready to try" });
      // Where the branch stands against main, from the first build on, as a built story's page always shows it.
      if (!activity.some((x) => x.kind === "main")) log({ kind: "main", title: "Latest main", ...mainDetail({ ...main, checked: "just now" }) });
      // The whole app has this story in it now.
      setActivity((a) => a.map((x) => (x.kind === "preview" && x.scope === "app" ? { ...x, withStory: true } : x)));
      // Notes written during the round are read now; they never redirected the build under way. That reply follows the
      // report once its words are out.
      const notes = notesDuringJob.current > 0;
      notesDuringJob.current = 0;
      post(
        {
          report: {
            outcome: "Done. Checker verified it: it does what the story asks, and every check passed.",
            next: autoOn.current
              ? `This story is on Auto, so the PM ${updating ? `updates pull request #${prNo}` : "creates the pull request"}, and it goes to ${mergerName} to check and merge on GitHub. The preview is ready to try. To change something, write a note and rebuild.`
              : updating
                ? `Try the preview. When it’s right, update pull request #${prNo}, and it goes back to ${mergerName} to merge. To change something, write a note and rebuild.`
                : `Try the preview. When it’s right, create the pull request, and it goes to ${mergerName} to check and merge on GitHub. To change something, write a note and rebuild.`,
          },
          // The phases, folded into one line under the reply.
          run: phases,
        },
        notes
          ? () =>
              post({
                text: ["I’ve read your note now that this round is over. It didn’t change the build that was running. To have it built, pick Building under Status: the next build is given every note since this one."],
              })
          : undefined,
      );
      move({ status: "in_review", need: "review", waitingOn: "You" });
      setJob(null);
      // Main came in with this build (the answer to a question about main): it's up to date now.
      if (mainWithBuild.current) {
        mainWithBuild.current = false;
        setMain({ behind: [], checked: "just now" });
        log({ kind: "main", title: "Latest main", state: "done", detail: "Up to date · brought in with this build" });
      }
      say("Build finished and verified by Checker. The preview is ready to try.");
    });
  };

  /**
   * In Thinking, a note or an answer revises the plan (statuses guide §2): the agent re-reads the thread,
   * updates the page and hands the story back, ready to approve. Nothing is built, no file changes.
   */
  const writePlan = (from: "story" | "note" | "answers") => {
    const specId = nextId("act");
    const engId = nextId("act");
    const fresh = from === "story";
    // After an answer, the agent first picks up where it left off; then it plans, and its reply writes itself in.
    const lead = from === "answers" ? 1100 : 0;
    const replyAt = 6200;
    const phases: RunPhase[] = [...(lead ? [{ key: "resume" as const, ms: lead }] : []), { key: "plan", ms: replyAt - lead }];
    const of = phases.length;
    const since = Date.now();
    const enter = (i: number) => setBusy({ kind: "working", label: LIVE_WORDS[phases[i].key], phase: phases[i].key, step: i + 1, of, since });
    enter(0);
    if (lead) later(lead, () => enter(1));
    later(1100, () => {
      log({ id: specId, kind: "spec", title: "Specification page", state: "working", detail: fresh ? "Writing" : from === "note" ? "Updating with your note" : "Updating with your answers" });
    });
    // The demo story stops at its one open choice before the plan is done (journey.ts): the specification page waits on
    // the answer, and the engineering page, written from it, comes after.
    if (fresh && journey && !entries.some((e) => e.kind === "question")) {
      const askAt = 4200;
      later(askAt, () => {
        patch(specId, { state: "waiting", detail: "Waiting on your answers" });
        post(
          {
            text: ["I’ve read it, and the plan is nearly written. One choice first: how early the reminder comes. What I found is below, with the option I’d pick."],
            run: [{ key: "plan", ms: askAt }],
          },
          () => {
            setBusy(null);
            add({ ...DEMO_QUESTION, id: nextId("question"), at: "Just now" });
            move({ status: "planning", need: "decision", waitingOn: "You" });
            say("A decision before the plan: how early the reminder comes.");
          },
        );
      });
      return;
    }
    later(3800, () => {
      patch(specId, { state: "done", detail: fresh ? "Draft ready for your OK" : from === "note" ? "Edited with your note" : "Updated with your answers" });
    });
    // Then the engineering page, written from the specification page (Shubham, 20 Nov: it comes after the spec).
    later(4400, () => {
      log({ id: engId, kind: "engineering", title: "Engineering page", state: "working", detail: fresh ? "Writing" : "Updating to match" });
    });
    later(replyAt, () => {
      patch(engId, { state: "done", detail: fresh ? "Draft ready for your OK" : "Updated to match" });
      post({
        report: {
          outcome: fresh ? "The plan is ready." : from === "note" ? "I’ve updated the plan with your note." : "Thanks, that settles it. The plan is ready.",
          next: autoOn.current ? "This story is on Auto, so the PM approves it and the build starts." : "Read it, then approve it to start the build. Nothing is built until you do.",
        },
        run: phases,
      });
      move({ status: "planning", need: "planning", waitingOn: "You" });
    });
  };

  /** A plain reply: the agent reads your message, then its answer writes itself in. */
  const reply = (text: string) => {
    setBusy({ kind: "thinking" });
    later(1300, () => post({ text: [text] }));
  };

  // ---- Keeping built work up to date with main (Shubham, 26 Nov, from hq-35) ----

  /** The newest "Latest main" line in Activity, and the pull request's. */
  const rowOf = (kind: ActivityItem["kind"]) => activity.find((x) => x.kind === kind)?.id;

  /**
   * Another story merged and touched the same files, so main moved on under this one. The PM brings it in by itself,
   * without asking and without moving the story: a merge of main into this branch, never a rebase, on the same branch
   * and the same pull request. Clashes where both sides can stay are settled by keeping both, and said in one line.
   * Then the checks run again, and the pull request gets the new version. The story stays where it was.
   * `at`: where to pick up, for a story whose update was already under way (the sample's "Fixing conflicts").
   */
  const updateFromMain = ({
    at = "start",
    behind = main.behind,
    clashes = main.clashes ?? 0,
    refused = false,
  }: { at?: "start" | "clashes"; behind?: number[]; clashes?: number; refused?: boolean } = {}) => {
    if (updatingMain.current || !behind.length) return;
    updatingMain.current = true;
    setMain((m) => ({ ...m, behind, clashes }));
    const who = refsOf(behind);
    const onPr = state.status === "pull_request";
    const mainId = rowOf("main");
    const prId = rowOf("pr");
    const since = Date.now();
    const step = (label: string, detail: string, merge?: PrMerge) => {
      setBusy({ kind: "working", label, since });
      if (mainId) patch(mainId, { state: "working", detail });
      if (onPr && merge) {
        setPrMerge(merge);
        if (prId) patch(prId, { state: "working", detail: merge === "checks" ? "Checks running" : "Bringing in the latest main" });
      }
    };
    let t = 0;
    if (at === "start") {
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `${who} merged into main · the PM is bringing it into this story (a merge, not a rebase)` });
      step(`Developer is bringing in ${who}`, `Bringing in ${who} · merging main in, not rebasing`, "updating");
      t += 1800;
    }
    if (clashes) {
      later(t, () => step(`Developer is fitting in both sides of ${clashes} clashes`, `${clashes} clashes with ${who} · keeping both sides`, "conflict"));
      t += 2200;
    }
    later(t, () => step("Tester is running the checks again", "Clashes settled · checks running", "checks"));
    t += 2000;
    later(t, () => {
      updatingMain.current = false;
      setBusy(null);
      const now: MainState = { behind: [], checked: "just now", settled: clashes || undefined };
      setMain(now);
      if (mainId) patch(mainId, mainDetail(now));
      const settled = clashes ? ` · ${clashes} clashes settled, both sides kept` : " · nothing clashed";
      // GitHub refused the update: the work here is up to date, the pull request isn't. Stuck, never "ready".
      if (onPr && refused) {
        setPrMerge("blocked");
        setUnsent(2);
        if (prId) patch(prId, { state: "failed", detail: PR_DETAIL.blocked() });
        add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Brought in ${who}${settled} · all checks passed · GitHub refused the update to pull request #${prNo}` });
        say(`GitHub refused the update to pull request #${prNo}.`);
        return;
      }
      if (onPr) {
        setPrMerge("ready");
        if (prId) patch(prId, { state: "done", detail: "Updated · ready to merge on GitHub" });
      }
      add({
        kind: "stage",
        id: nextId("stage"),
        at: "Just now",
        text: `Brought in ${who}${settled} · all checks passed${onPr ? ` · pull request #${prNo} updated` : ""}`,
      });
      say(`Up to date with main.${onPr ? ` Pull request #${prNo} updated.` : ""}`);
    });
  };

  /** GitHub refused the update (CraftHQ can't write to it): reconnecting sends what's waiting, straight away. */
  const sendToGitHub = () => {
    const prId = rowOf("pr");
    const n = Math.max(1, unsent);
    setBusy({ kind: "working", label: `Sending ${n} ${n === 1 ? "update" : "updates"} to pull request #${prNo}`, since: Date.now() });
    if (prId) patch(prId, { state: "working", detail: "Sending to GitHub" });
    later(1800, () => {
      setBusy(null);
      setPrMerge("ready");
      setUnsent(0);
      if (prId) patch(prId, { state: "done", detail: "Updated · ready to merge on GitHub" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `GitHub reconnected · pull request #${prNo} updated with ${n} ${n === 1 ? "update" : "updates"} · with ${mergerName} to merge` });
      showToast(`Pull request #${prNo} updated.`);
    });
  };

  // ---- A conflict found when you create the pull request (Shubham, 27 Nov: hq-26 against Deepak's merged hq-25) ----

  /**
   * Create pull request on a story that main moved on under: it's compared with main first. Nothing conflicts and the
   * pull request is created straight away (actions.createPr). Something does, and the story stays In review while one
   * card says who merged first, what it touches and what happens next, with one button to settle it and carry on.
   */
  const checkBeforePr = () => {
    const who = refsOf(main.behind);
    const n = main.clashes ?? 0;
    const mainId = rowOf("main");
    setBusy({ kind: "working", label: "Comparing this story with the latest main", since: Date.now() });
    if (mainId) patch(mainId, { state: "working", detail: `Comparing with ${who}` });
    later(1800, () => {
      setBusy(null);
      setPushConflict("pr");
      if (mainId) patch(mainId, { state: "waiting", detail: `${n} conflicts with ${who} · ${autoOn.current ? "the PM settles them on Auto" : "waiting for your OK"}` });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Compared with main before creating the pull request · ${who} merged first and changed the same lines in ${n} places` });
      say(`${n} conflicts with ${who}. Nothing was sent to GitHub.`);
    });
  };

  /** The card's one button: main is merged in (never a rebase), both sides of every conflict are kept, the checks run
   *  again, and only then is the pull request created. A step that can't be settled this way would stop and ask. */
  const createPrNow = useRef<(run?: AutoRun) => void>(() => {});
  useEffect(() => {
    createPrNow.current = (run) => actions.createPr(run);
  });
  const settleThenPr = (run?: AutoRun) => {
    const who = refsOf(main.behind);
    const n = main.clashes ?? 0;
    const mainId = rowOf("main");
    const since = Date.now();
    const step = (label: string, detail: string) => {
      setBusy({ kind: "working", label, since });
      if (mainId) patch(mainId, { state: "working", detail });
    };
    setPushConflict(false);
    add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Resolving the conflict with ${who}, ${run ? `by ${AUTO_BY}` : "asked by you"} · main is merged in, not rebased` });
    step(`Developer is bringing in ${who}`, `Bringing in ${who} · merging main in, not rebasing`);
    later(1800, () => step(`Developer is keeping both sides of ${n} conflicts`, `${n} conflicts with ${who} · keeping both sides`));
    later(3200, () => step("Developer is rebuilding it with both changes", `${n} conflicts resolved · rebuilding`));
    later(4600, () => step("Tester is running the checks again", "Rebuilt · checks running"));
    const ids = main.behind;
    later(6000, () => {
      setMain({ behind: [], checked: "just now", settled: n || undefined });
      if (n) setTouched({ ids, n });
      if (mainId) patch(mainId, { state: "done", detail: `Up to date · ${n} conflicts, both sides kept` });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Brought in ${who} · ${n} conflicts resolved, both sides kept · rebuilt, all checks passed` });
      setBusy({ kind: "working", label: "Creating the pull request", since });
    });
    // A beat later, so the page has the settled state when the pull request is created.
    later(6900, () => {
      setBusy(null);
      createPrNow.current(run);
    });
  };

  // ---- Another story merges while this one is in review ("Rebase to main", Shubham, 14 Dec) ----

  /**
   * Another story merged into main while this one is in review (his example: Ajay's login story merged first, Vijay's
   * was in review). It's compared with this story straight away, not when you create the pull request, because the
   * preview you're trying doesn't have the other story yet, so it isn't what would ship. Nothing conflicts: main comes
   * in by itself, as upkeep. Something does: one card now ("Resolve conflict and rebuild") and a notice in your bell.
   */
  const mergedUnder = (id: number, clashes: number) => {
    if (!clashes) return updateFromMain({ behind: [id], clashes: 0 });
    const ref = `hq-${id}`;
    const whose = ownerFirstOf(id);
    const rowId = rowOf("main") ?? nextId("act");
    const comparing = `${ref} merged · comparing it with this story`;
    setMain({ behind: [id], checked: "just now", clashes, onPush: true });
    if (rowOf("main")) patch(rowId, { state: "working", detail: comparing });
    else log({ id: rowId, kind: "main", title: "Latest main", state: "working", detail: comparing });
    // The whole app is main's, so it has the other story in it too.
    setActivity((a) => a.map((x) => (x.kind === "preview" && x.scope === "app" ? { ...x, alsoIn: [id] } : x)));
    add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `${whose ? `${whose}’s ` : ""}${ref} merged into main · the PM is comparing it with this story now, while you review` });
    setBusy({ kind: "working", label: "Comparing this story with the latest main", since: Date.now() });
    later(1800, () => {
      setBusy(null);
      setPushConflict("review");
      patch(rowId, { state: "waiting", detail: `${clashes} conflicts with ${ref} · ${autoOn.current ? "the PM settles them on Auto" : "waiting for your OK"}` });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Compared with main · ${ref} changed the same lines in ${clashes} places · the preview you’re trying doesn’t have it yet` });
      addNotice({
        id: `conflict-${story.id}-${Date.now()}`,
        storyId: story.id,
        from: { kind: "bot", id: "pm" },
        text: [`${whose ? `${whose}’s ` : ""}${ref} merged and changes the same lines as `, story.title, ". Resolve it before the pull request"],
        when: "just now",
        action: "Resolve",
      });
      say(`${clashes} conflicts with ${ref}. Nothing was sent to GitHub.`);
    });
  };

  /**
   * The card's button when the conflict was found during review: main is merged in (never a rebase), both sides of every
   * conflict are kept, the story is rebuilt with both changes, and every check runs again, the other story's too, so
   * its work is still there. The story stays in review with a fresh preview to try, because that's what would ship
   * now. The pull request comes after, from the review card, and tells the other story's owner (actions.createPr).
   */
  const settleInReview = (run?: AutoRun) => {
    const ids = main.behind;
    const who = refsOf(ids);
    const n = main.clashes ?? 0;
    const owners = ownersOf(ids);
    const mainId = rowOf("main");
    const storyPreview = activity.find((x) => x.kind === "preview" && x.scope !== "app");
    const since = Date.now();
    const step = (label: string, detail: string) => {
      setBusy({ kind: "working", label, since });
      if (mainId) patch(mainId, { state: "working", detail });
    };
    setPushConflict(false);
    add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Resolving the conflict with ${who}, ${run ? `by ${AUTO_BY}` : "asked by you"} · main is merged in, not rebased` });
    step(`Developer is bringing in ${who}`, `Bringing in ${who} · merging main in, not rebasing`);
    later(1800, () => step(`Developer is keeping both sides of ${n} conflicts`, `${n} conflicts with ${who} · keeping both sides`));
    later(3200, () => {
      step("Developer is rebuilding it with both changes", `${n} conflicts resolved · rebuilding`);
      stopPreviews("Rebuilding");
      if (storyPreview) patch(storyPreview.id, { state: "working", run: "off", detail: `Rebuilding with ${who}` });
    });
    later(4600, () => step(`Tester is running every check again, ${who}’s too`, `Rebuilt · checks running, ${who}’s too`));
    later(6200, () => {
      setMain({ behind: [], checked: "just now", settled: n || undefined });
      if (mainId) patch(mainId, { state: "done", detail: `Up to date · ${n} conflicts, both sides kept` });
      if (storyPreview) patch(storyPreview.id, { state: "done", run: "off", detail: `Rebuilt with ${who} · ready to try` });
      // This story's preview has the other story in it now, as the whole app already had.
      setActivity((a) => a.map((x) => (x.kind === "preview" && x.scope === "app" ? { ...x, alsoIn: undefined } : x)));
      if (n) setTouched({ ids, n });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Brought in ${who} · ${n} conflicts resolved, both sides kept · rebuilt · all checks passed, ${who}’s too` });
      move({ status: "in_review", need: "review", waitingOn: "You" });
      post({
        report: {
          outcome: `Rebuilt with ${who}: ${n} conflicts, both changes kept, and every check passed, ${who}’s too.`,
          next: `Try the preview again: it’s what would ship now. When it’s right, create the pull request.${owners ? ` ${owners} is told then, because it changes lines ${who} wrote.` : ""}`,
        },
      });
      say(`Rebuilt with ${who}. Ready for your review.`);
    });
  };

  // A story opened while main is being brought in (another story merged first): the update plays on from where it
  // was, without anyone asking. The latest function is kept in a ref so the effect runs once, on open.
  const resumeUpdate = useRef(() => {});
  useEffect(() => {
    resumeUpdate.current = () => updateFromMain({ at: story.pr?.merge === "conflict" ? "clashes" : "start" });
  });
  useEffect(() => {
    if (!story.main?.behind.length || story.main.onPush || (story.status !== "pull_request" && story.status !== "in_review")) return;
    const t = window.setTimeout(() => resumeUpdate.current(), 1200);
    return () => window.clearTimeout(t);
  }, [story]);

  /**
   * The one kind of clash that asks you: main removed or changed something this story needs (hq-35's decision #127:
   * main replaced the Home events list its ETA button sat on). Both sides can't simply stay, so the PM stops, says
   * what happened, and asks, with a recommendation and a default. Every other clash it settles itself.
   */
  const askAboutRemoval = () => {
    const mainId = rowOf("main");
    add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "hq-5 merged into main · the PM is bringing it into this story (a merge, not a rebase)" });
    setBusy({ kind: "working", label: "Developer is bringing in hq-5", since: Date.now() });
    setMain((m) => ({ ...m, behind: [5], clashes: 0 }));
    if (mainId) patch(mainId, { state: "working", detail: "Bringing in hq-5 · merging main in, not rebasing" });
    later(2200, () => {
      setBusy(null);
      const id = nextId("question");
      setMainQuestion(id);
      if (mainId) patch(mainId, { state: "waiting", detail: "hq-5 removed something this story needs" });
      setPrMerge("conflict");
      move({ status: state.status, need: "decision", waitingOn: "You" });
      add({
        kind: "question",
        id,
        at: "Just now",
        question:
          "hq-5 replaced the Home events list with the real Home feed, and this story’s ETA button sat on that list. Both can’t stay. Where should the button go? With no answer by tomorrow, the first choice goes ahead.",
        options: [
          "On the event page, beside Check in, as the design shows (recommended)",
          "A small events list back on Home, just for the button",
          "Leave it for now: the pull request can’t be merged until this is settled",
        ],
      });
      say("A question about main: hq-5 removed something this story needs.");
    });
  };

  /** The answer to that question. Moving the button changes what the story does, so it's a rebuild, not upkeep. */
  const answerRemoval = (option: number) => {
    setMainQuestion(null);
    if (option === 2) {
      move({ status: state.status });
      reply("Left as it is. The pull request stays behind main and can’t be merged until the button has a place. Say here when you want to settle it.");
      return;
    }
    mainWithBuild.current = true;
    setPrMerge("ready");
    move({ status: state.status });
    const mainId = rowOf("main");
    if (mainId) patch(mainId, { state: "working", detail: "Bringing in hq-5 with the rebuild" });
    runBuild(option === 0 ? "Answered by you · rebuild with the ETA button on the event page" : "Answered by you · rebuild with a small events list on Home");
  };

  /** "Does it clash with main?", "update the pr": where it stands, in plain words, and an update if main moved on. */
  const answerAboutMain = () => {
    if (prMerge === "blocked" && state.status === "pull_request") {
      reply(
        `Pull request #${prNo} isn’t updated: GitHub refused it, because CraftHQ can’t write to the repository. The work here is up to date with main (checked ${main.checked}), and ${unsent} ${unsent === 1 ? "update is" : "updates are"} waiting to be sent. Reconnect GitHub on the card below and they’re sent straight away.`,
      );
      return;
    }
    if (updatingMain.current) {
      reply(`I’m bringing in ${refsOf(main.behind)} right now. The Status box says so while I do, and this story stays where it is.`);
      return;
    }
    if (main.behind.length) {
      reply(
        `${refsOf(main.behind)} merged into main since this story last took it in. I’m bringing it in now: a merge, not a rebase, on the same branch${pr === "open" ? ` and pull request #${prNo}` : ""}. Where both sides can stay, I keep both; I’ll ask you only if main removed something this story needs.`,
      );
      later(3000, () => updateFromMain());
      return;
    }
    const mainId = rowOf("main");
    if (mainId) patch(mainId, mainDetail({ ...main, checked: "just now", settled: undefined }));
    setMain((m) => ({ ...m, checked: "just now" }));
    reply(
      state.status === "pull_request"
        ? `Up to date with main (checked just now), and nothing clashes. Pull request #${prNo} on GitHub has this exact version, with ${mergerName} to merge.`
        : "There’s no pull request yet. When you create it, it starts from this version, which is up to date with main (checked just now), with nothing clashing.",
    );
  };

  /** A job from a message: in the log and the chat while it works, then done, with the agent's reply. */
  const runTask = (task: Task, built: boolean) => {
    // What was asked for shows where it lands: its box opens while the job runs, and folds again once it's done.
    openForJob(task.kind === "spec" || task.kind === "engineering" ? "pages" : "preview");
    // The whole app, asked for in a message ("show me the whole app"): the final preview. Once the build is done it's
    // started on its own line, as its Start button does; before that the reply says when it comes.
    const wholeApp = task.kind === "preview" && task.scope === "app" ? activity.find((x) => x.kind === "preview" && x.scope === "app") : undefined;
    if (wholeApp) {
      setBusy({ kind: "thinking" });
      if (!built) {
        later(900, () => post({ text: [task.reply] }));
        return;
      }
      later(700, () => {
        if (wholeApp.run !== "on") preview.start(wholeApp.id, task.device);
        setBusy({ kind: "working", label: `Builder is ${task.doing.charAt(0).toLowerCase()}${task.doing.slice(1)}`, since: Date.now() });
      });
      later(700 + task.ms, () => post({ text: [task.reply] }));
      return;
    }
    const id = nextId("act");
    const notYet = task.kind === "preview" && !built;
    const startsPreview = task.kind === "preview" && !notYet;
    if (startsPreview) stopPreviews("Stopped");
    setBusy({ kind: "thinking" });
    later(700, () => {
      log({ id, kind: task.kind, title: task.title, state: "working", detail: task.doing, device: task.device, count: task.count });
      // By the robot's name in the chat ("Builder is taking screenshots on web"); the activity line keeps the short words.
      setBusy({ kind: "working", label: `Builder is ${task.doing.charAt(0).toLowerCase()}${task.doing.slice(1)}`, since: Date.now() });
    });
    later(700 + task.ms, () => {
      patch(id, {
        state: notYet ? "info" : "done",
        detail: task.done,
        count: task.count,
        ...(startsPreview ? { run: "on" as const, startedAt: Date.now() } : {}),
      });
      post({ text: [task.reply], files: task.files });
      say(startsPreview ? `Preview running on ${task.device ?? "web"}.` : `${task.title}: done. ${task.done}.`);
    });
  };

  /** `quiet`: the PM's own step on Auto. No toast (robot events never interrupt), so nothing to undo from here. */
  const withUndo = (message: string, quiet = false) => {
    if (quiet) return;
    const before = { entries, state, changed, activity, pr, prNo, prDraft, prConfirm, gate: gateNow };
    showToast(message, {
      label: "Undo",
      run: () => {
        stopAgent();
        previewTimers.current.clear();
        setEntries(before.entries);
        // The story goes back; a running preview keeps running.
        setActivity((now) => restoreActivity(before.activity, now));
        setSaid("");
        setState(before.state);
        setChanged(before.changed);
        setPr(before.pr);
        setPrNo(before.prNo);
        setPrDraft(before.prDraft);
        setPrConfirm(before.prConfirm);
        // The step that comes back stays with you: on Auto, the PM doesn't take it again straight away.
        setGateSeen({ id: before.gate, stays: before.gate !== null, opened: true });
        notesDuringJob.current = 0;
      },
    });
  };

  const ref = storyRef(story.id);
  // What Story details shows: the why and detail as typed into New story, or, for a conversation written by hand, its
  // first message as sent; the files with it; who wrote it and when.
  const created = entries.find((e) => e.kind === "created");
  const storyEntry = entries.find((e) => e.kind === "message" && e.author.kind === "person");
  const brief: StoryBrief = {
    ref,
    title: story.title,
    column: columnLabel(state.status),
    why: story.why,
    detail: story.detail,
    ask:
      !story.why && !story.detail && storyEntry?.kind === "message" && storyEntry.text && storyEntry.text.join("") !== titleOnlyAsk(story.title)
        ? storyEntry.text
        : undefined,
    files: storyEntry?.kind === "message" ? storyEntry.files : undefined,
    writtenBy: created?.kind === "created" ? (created.by.kind === "agent" ? "the agent" : created.by.name) : undefined,
    writtenAt: created?.at,
    owner: ownerName,
    ownerInitials: owner?.kind === "person" ? owner.initials : undefined,
    source: facts.source,
    repository: facts.repository,
  };
  // A long story shows in the chat as its "why" and a card that opens Story details (Shubham, 26 Nov).
  const card = storyEntry ? storyCardFor(brief) : null;
  const storyCard = card && storyEntry ? { entryId: storyEntry.id, ...card } : undefined;
  const actions = {
    // Done from In review: there was nothing to merge. A story with code is done when its pull request is merged.
    accept: () => {
      withUndo(`${ref} marked Done.`);
      move({ status: "done" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Marked Done by you · nothing to merge" });
      log({ kind: "stage", title: "Marked Done by you", state: "info", detail: "", move: { from: columnLabel(state.status), to: "Done" } });
    },
    // The review is done: the PM opens the pull request on GitHub (or updates the open one), and it goes to the one
    // person with GitHub access to check and merge. Robots never merge.
    createPr: (run?: AutoRun) => {
      // Main moved on under a story still in review: compare first, and say so if something conflicts.
      if (main.onPush && main.behind.length) return checkBeforePr();
      const updating = pr === "open";
      const number = pr === "merged" || pr === "closed" ? prNo + 1 : prNo;
      const by = run ? AUTO_BY : "you";
      withUndo(
        run
          ? `The PM ${updating ? "updated" : "created"} pull request #${number} on Auto. It’s with ${mergerFirst} to check and merge.`
          : `Pull request #${number} ${updating ? "updated" : "created"}. It’s with ${mergerFirst} to check and merge.`,
        run && !run.asked,
      );
      setPr("open");
      setPrNo(number);
      setPrMerge("ready");
      setUnsent(0);
      move({ status: "pull_request" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Pull request ${updating ? "updated" : "created"} by ${by} · ${run ? "" : "the PM "}${updating ? "updated" : "opened"} #${number} on GitHub, with ${mergerName} to merge` });
      // It changes lines another story wrote (a conflict settled on the way here), so that story's owner is told now,
      // while it waits to be merged, so there's time to say something ("Rebase to main", 14 Dec). Never for a merge
      // that touched nothing of theirs.
      const told = touched ? ownersOf(touched.ids) : "";
      log({ kind: "pr", title: `Pull request #${number}`, state: "done", detail: `Ready to merge · with ${mergerFirst}${told ? ` · ${told} told` : ""}` });
      if (touched && told) {
        const theirs = refsOf(touched.ids);
        add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `${told} told · pull request #${number} changes ${touched.n} places ${theirs} changed, both sides kept` });
        setToldNotice({
          id: `told-${story.id}-${Date.now()}`,
          storyId: story.id,
          from: { kind: "person", name: data.viewer.name, initials: data.viewer.initials },
          text: [`${firstName(data.viewer)}’s `, story.title, ` changes ${touched.n} places your ${theirs} changed. Both sides were kept. See it before pull request #${number} is merged`],
          when: "just now",
        });
      }
      setTouched(null);
      log({ kind: "stage", title: `Pull request ${updating ? "updated" : "created"} by ${by}`, state: "info", detail: "", move: { from: "In review", to: "Pull request" } });
    },
    // Merged on GitHub by a person, and confirmed here (robots never merge): the story is done.
    merged: () => {
      withUndo(`Pull request #${prNo} marked as merged. ${ref} is done.`);
      setPr("merged");
      move({ status: "done" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Pull request #${prNo} marked as merged by you · Done` });
      log({ kind: "pr", title: `Pull request #${prNo}`, state: "done", detail: "Merged into main" });
      log({ kind: "stage", title: "Merged", state: "info", detail: "", move: { from: columnLabel(state.status), to: "Done" } });
    },
    // Not merging after all: the pull request closes on GitHub and the story is closed, not merged.
    close: () => {
      withUndo(`Pull request #${prNo} closed without merging. ${ref} is closed.`);
      setPr("closed");
      move({ status: "done" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Pull request #${prNo} closed without merging, by you` });
      log({ kind: "pr", title: `Pull request #${prNo}`, state: "done", detail: "Closed without merging" });
      log({ kind: "stage", title: "Closed by you", state: "info", detail: "", move: { from: "Pull request", to: "Done" } });
    },
    approve: (run?: AutoRun) => {
      const by = run ? AUTO_BY : "you";
      withUndo(run ? `The PM approved ${ref} on Auto. Builder starts building when it picks it up.` : `${ref} approved. Builder starts building when it picks it up.`, run && !run.asked);
      settlePlan();
      runBuild(state.status === "new" ? `Approved by ${by}` : `Plan approved by ${by}`);
    },
    defaults: () => {
      withUndo(`Defaults kept for ${ref}, and it’s approved.`);
      // Each open question takes what it said happens with no answer (its fallback), else its first option.
      setEntries((es) => es.map((e) => (e.kind === "question" && !e.answer ? { ...e, answer: { option: e.fallback?.option ?? 0, by: "Default", at: "Just now" }, fresh: true } : e)));
      settlePlan();
      runBuild("Defaults kept · plan approved by you");
    },
    // A stopped build is never re-run: trying again is a new approval, built from the story as it is now.
    restart: (run?: AutoRun) => {
      withUndo(run ? `The PM started ${ref} again on Auto. A new build starts from the story as it is now.` : `${ref} approved again. A new build starts from the story as it is now.`, run && !run.asked);
      runBuild(`Approved again by ${run ? AUTO_BY : "you"} · a new build`);
    },
    plan: (run?: AutoRun) => {
      // From New, or a story waiting to be planned: the description is the plan's first input.
      if (state.status === "new" || state.need === "triage") {
        const by = run ? AUTO_BY : "you";
        withUndo(run ? `The PM moved ${ref} to Planning on Auto. Asker writes a plan from the description.` : `${ref} moved to Planning. Asker writes a plan from the description.`, run && !run.asked);
        move({ status: "planning" });
        add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Moved to Planning by ${by}` });
        log({ kind: "stage", title: `Moved to Planning by ${by}`, state: "info", detail: "" });
        writePlan("story");
        return;
      }
      // From later on, moving back asks for nothing by itself: a plan is written in answer to a note.
      withUndo(`${ref} moved back to Planning. Nothing is built; say in a note what should change.`);
      move({ status: "planning" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Moved back to Planning by you" });
      log({ kind: "stage", title: "Moved back to Planning by you", state: "info", detail: "", move: { from: columnLabel(state.status), to: "Planning" } });
      setRebuild(false);
      requestAnimationFrame(focusComposer);
    },
    cancel: () => {
      withUndo(`${ref} cancelled. Nothing more happens on it.`);
      move({ status: "cancelled" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Cancelled by you" });
      log({ kind: "stage", title: "Cancelled by you", state: "info", detail: "", move: { from: columnLabel(state.status), to: "Cancelled" } });
    },
    // Not yours to decide: the decision goes to a teammate, and the story is paused for you until they act or you take
    // it back. Only the turn moves; the owner stays.
    handoff: (initials: string) => {
      const p = data.people.find((x) => x.initials === initials);
      const what = state.need ? HANDOFF[state.need] : undefined;
      if (!p || !state.need || !what) return;
      withUndo(`${ref} sent to ${p.name}. It’s paused for you until ${firstName(p)} ${what.until}.`);
      setHandoff({ name: p.name, initials: p.initials, need: state.need });
      move({ ...state, waitingOn: p.name });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Sent to ${p.name} by you, to ${what.to}` });
      log({ kind: "stage", title: `Sent to ${p.name}`, state: "info", detail: `To ${what.to}. Paused for you until then.` });
    },
    takeBack: () => {
      if (!handedTo) return;
      setHandoff(null);
      move({ ...state, waitingOn: "You" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Taken back from ${handedTo.name} by you` });
      log({ kind: "stage", title: `Taken back from ${handedTo.name}`, state: "info", detail: "It’s your decision again." });
      dropUndo(); // the send's Undo would only do the same now
      showToast(`${ref} is back with you.`);
    },
    // These hand over to the message box, which comes back in the decision's place.
    changes: () => {
      setRebuild(true);
      writeFirst();
    },
    write: () => {
      setRebuild(false);
      writeFirst();
    },
  };

  // ---- Teammates on the same story ----

  /** A teammate's change, applied here: the status row, the decision and the activity update in place, the chat
   *  gets a line, and a banner says who did it and what it means for you (DESIGN.md §6.5, §8.4). */
  const applyTeammate = (to: TeammateMove, at: number) => {
    const hadYours = isYours(state) ? state.need : undefined;
    const wasBuilding = Boolean(job);
    const fresh = state.status === "new" || state.status === "planning";
    const entryId = nextId("stage");
    stopAgent();
    dropUndo();
    setRefusal(null);
    if (to === "planning") {
      move({ status: "planning" });
      add({ kind: "stage", id: entryId, at: "Just now", text: `Moved back to Planning by ${mateName}` });
      log({ kind: "stage", title: `Moved back to Planning by ${mateFirst}`, state: "info", detail: "", move: { from: columnLabel(state.status), to: "Planning" } });
    } else {
      if (fresh) settlePlan();
      runBuild(fresh ? `Plan approved by ${mateName}` : `Approved again by ${mateName} · a new build`, entryId);
    }
    // "Skye approved this again a moment ago. It’s rebuilding. Your review is on hold."
    const then = to === "planning" ? (wasBuilding ? "The build that was running stopped." : undefined) : fresh ? "It’s building now." : "It’s rebuilding.";
    setBanner({
      who: mateFirst,
      did: to === "planning" ? "moved this back to Planning" : fresh ? "approved the plan" : "approved this again",
      means: [then, hadYours ? ON_HOLD[hadYours] : undefined].filter(Boolean).join(" ") || undefined,
      at,
      entryId,
    });
  };

  /** Demo: a teammate moves the story, either straight away, or "late" (this page doesn't know yet). */
  const teammateMove = (to: TeammateMove, late: boolean) => {
    const at = Date.now();
    if (late) setPending({ to, at });
    else applyTeammate(to, at);
  };

  /** Catch up with a teammate's change this page hadn't heard of. */
  const catchUp = () => {
    if (!pending) return;
    const p = pending;
    setPending(null);
    applyTeammate(p.to, p.at);
  };

  /** "See what changed": the banner goes, and the chat shows the teammate's line, tinted for a moment. */
  const seeChange = () => {
    if (!banner) return;
    const id = banner.entryId;
    setBanner(null);
    setAtBottom(false);
    setHighlight(id);
    holdScroll.current = Date.now() + 1200;
    requestAnimationFrame(() => document.querySelector(`[data-entry="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  /** Every move is checked against the story as it is, not as this page last showed it (statuses guide §7). If a
   *  teammate changed it first, nothing is applied and this says why. */
  const refuse = (verb: string) =>
    pending ? `Couldn’t ${verb}: ${mateFirst} ${pending.to === "planning" ? "moved it back to Planning" : "approved it again"} ${ago(Date.now(), pending.at)}.` : null;
  const guard = (verb: string, fn: () => void) => {
    const why = refuse(verb);
    if (!why) return fn();
    setRefusal(why); // shown on the decision card in the chat, where the button was
  };
  // The decision's buttons, each checked when pressed (closures, so nothing runs while the page renders).
  const act = {
    accept: () => guard("mark it Done", actions.accept),
    createPr: () => guard("create the pull request", actions.createPr),
    approve: () => guard("approve it", actions.approve),
    defaults: () => guard("approve it", actions.defaults),
    restart: () => guard("start it again", actions.restart),
    plan: () => guard("move it to Planning", actions.plan),
    cancel: () => guard("cancel it", actions.cancel),
    changes: () => guard("ask for changes", actions.changes),
    handoff: (initials: string) => guard("send it on", () => actions.handoff(initials)),
    takeBack: () => guard("take it back", actions.takeBack),
  };

  /** A choice in the ⋯ menu. Refused (with the reason, shown in the menu) when a teammate moved it first;
   *  otherwise it ends whatever the robots had under way for the old status, then applies. Cancelling while
   *  Builder is building asks first, since the build is thrown away (DESIGN.md §6.11). */
  const changeStatus = (to: StatusMove): string | undefined => {
    const why = refuse(MOVE_VERB[to]);
    if (why) return why;
    if (to === "cancelled" && state.status === "in_progress") {
      setConfirmCancel(true);
      return undefined;
    }
    stopAgent();
    if (to === "cancelled") actions.cancel();
    else if (to === "pull_request") actions.createPr();
    else if (to === "close") actions.close();
    else if (to === "done") actions.accept();
    else if (to === "planning") actions.plan();
    // Approved: build, rebuild, reopen or try again, depending on where the story is.
    else if (state.status === "new" || state.status === "planning") actions.approve();
    else if (state.status === "in_review" || state.status === "pull_request") {
      withUndo(`${ref} sent back to build. Builder rebuilds with your notes, then Checker checks it again.`);
      runBuild("Approved again by you · rebuild with your notes");
    } else if (state.status === "done" || state.status === "cancelled") {
      withUndo(`${ref} reopened. Builder starts a new build from the story as it is now.`);
      runBuild("Reopened and approved by you");
    } else actions.restart();
    return undefined;
  };

  // ---- The pull request's own box (Shubham, 30 Nov: the live product's section, in place of the Code part) ----
  const prState: PrState = pr === "open" ? (prDraft ? "draft" : "open") : pr;
  /** The repository's name, as GitHub shows it: "we-pop". */
  const repoName = initial.facts.repository;
  const viewerFirst = data.viewer.name.split(" ")[0];
  // Who last confirmed its state, until someone does here: the thread's last line about the pull request.
  const prLine = [...entries].reverse().find((e) => e.kind === "stage" && /pull request/i.test(e.text));
  const prBy = prLine?.kind === "stage" ? prLine.text.match(new RegExp(`by (you|${AUTO_BY}|[A-Z][a-z]+)`))?.[1] : undefined;
  const prConfirmedInThread = prLine ? { at: prLine.at, by: prBy === "you" ? viewerFirst : prBy } : undefined;
  /** Now, as the live product writes it ("30 Nov 2026, 12:49 pm IST"), by the viewer unless someone else confirmed it
   *  (Deepak, merging on GitHub). Only called from handlers. */
  const confirmNow = (by = viewerFirst) =>
    setPrConfirm({
      at: new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZoneName: "short" }).format(new Date()),
      by,
    });
  /** The state, set by hand. Merged and Closed without merging end the story; Open or Draft on an ended one reopens it. */
  const setPrState = (to: SetPrState) => {
    if (to === prState || locked) return;
    if (to === "merged" || to === "closed") {
      const why = refuse(to === "merged" ? "mark it merged" : "close it");
      if (why) {
        showToast(why);
        return;
      }
      stopAgent();
      if (to === "merged") actions.merged();
      else actions.close();
      confirmNow();
      return;
    }
    const again = pr !== "open";
    withUndo(
      again
        ? `Pull request #${prNo} is ${to === "draft" ? "a draft" : "open"} again.${to === "open" ? ` It’s with ${mergerFirst} to check and merge.` : ""}`
        : `Pull request #${prNo} set to ${to === "draft" ? "Draft" : "Open"}.`,
    );
    setPrDraft(to === "draft");
    if (again) {
      setPr("open");
      setPrMerge("ready");
      move({ status: "pull_request" });
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Pull request #${prNo} reopened by you${to === "draft" ? " as a draft" : ""}` });
      log({ kind: "stage", title: "Pull request reopened by you", state: "info", detail: "", move: { from: columnLabel(state.status), to: "Pull request" } });
    }
    confirmNow();
  };
  /** "Update PR" or "Create PR": the same move as the decision's own button, checked the same way. */
  const pushPr = () => {
    if (pr !== "open") setPrDraft(false);
    const why = changeStatus("pull_request");
    if (why) showToast(why);
    else confirmNow();
  };

  /** Demo: the one person with GitHub access merges the pull request there, and CraftHQ hears of it. Robots never merge,
   *  and it isn't the viewer's action, so there's no toast and no Undo. */
  const mergedOnGitHub = () => {
    setPr("merged");
    setPrDraft(false);
    move({ status: "done" });
    add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `Pull request #${prNo} merged on GitHub by ${mergerName} · Done` });
    log({ kind: "pr", title: `Pull request #${prNo}`, state: "done", detail: "Merged into main" });
    log({ kind: "stage", title: `Merged by ${mergerFirst}`, state: "info", detail: "", move: { from: columnLabel(state.status), to: "Done" } });
    confirmNow(mergerFirst);
    say(`${mergerFirst} merged pull request #${prNo}. The story is done.`);
  };

  /** Confirmed: the build stops and is thrown away. No Undo: the build can't come back. */
  /** The confirm closes: focus goes back to the ⋯ button it was opened from (DESIGN.md §7.9). */
  const closeConfirm = () => {
    setConfirmCancel(false);
    requestAnimationFrame(() => document.getElementById(MORE_BUTTON_ID)?.focus());
  };
  const cancelRunning = () => {
    closeConfirm();
    stopAgent();
    stopPreviews("Stopped");
    move({ status: "cancelled" });
    add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Cancelled by you · the build was stopped" });
    log({ kind: "stage", title: "Cancelled by you", state: "info", detail: "", move: { from: columnLabel(state.status), to: "Cancelled" } });
    setActivity((a) => a.map((x) => (x.state === "working" ? { ...x, state: "failed", detail: "Stopped" } : x)));
    showToast(`${ref} cancelled. The build was stopped.`);
  };

  // The story that merged first, by name ("hq-25 (Phone sign-up and verification code)"), for the conflict card.
  const mergedFirst = main.behind.map((id) => `hq-${id}${data.stories.some((x) => x.id === id) ? ` (${data.stories.find((x) => x.id === id)?.title})` : ""}`).join(", ");
  // The same, with whose it is ("Skye’s hq-25 (Phone sign-up and verification code)"), for the card found during review.
  const mergedOwned = main.behind
    .map((id) => {
      const o = ownerFirstOf(id);
      const t = data.stories.find((x) => x.id === id)?.title;
      return `${o ? `${o}’s ` : ""}hq-${id}${t ? ` (${t})` : ""}`;
    })
    .join(", ");
  // Who a decision can be sent to: everyone on the team but you.
  const teammates = data.people.filter((p) => p.id !== data.viewer.id);
  // "Needs your OK": what's waiting on the viewer, as the conversation's last card.
  const ask: AskCard | null = busy || autoGoes
    ? null
    : state.need === "stuck"
      ? {
          label: "Stopped",
          tone: "stuck",
          title: "The preview couldn’t start",
          meta: "Try again for a new build from the story as it is now, or write a note.",
          primary: { label: "Try again", onClick: act.restart },
        }
      : state.status === "pull_request" && prMerge === "blocked"
        ? {
            label: "Stuck",
            tone: "stuck",
            title: `Couldn’t update pull request #${prNo}`,
            meta: `GitHub refused it: CraftHQ can’t write to the repository. ${unsent} ${unsent === 1 ? "update is" : "updates are"} saved here (the latest main brought in, checks passed), but GitHub still shows the older version. Reconnect GitHub with write access and they’re sent straight away.`,
            primary: { label: "Reconnect GitHub", onClick: sendToGitHub },
          }
      : pushConflict === "review" && state.status === "in_review"
        ? {
            label: "Conflict with main",
            title: `${refsOf(main.behind)} changed the same lines`,
            meta: `${mergedOwned} was merged into main while you were reviewing this story, and it changes ${main.clashes ?? 0} places this story changes too. The preview you’re trying doesn’t have it, so it isn’t what would ship. Both changes can stay: Developer keeps both and rebuilds it, Tester runs every check again (${refsOf(main.behind)}’s too), then you try the preview again before the pull request. Nothing was sent to GitHub.`,
            primary: { label: "Resolve conflict and rebuild", onClick: () => settleInReview() },
            secondary: { label: "Not now", onClick: () => setPushConflict(false) },
          }
      : pushConflict && state.status === "in_review"
        ? {
            label: "Conflict with main",
            title: `${refsOf(main.behind)} changed the same lines`,
            meta: `${mergedFirst} was merged into main while this story was in review, and it changes ${main.clashes ?? 0} places this story changes too. Nothing was sent to GitHub. Both changes can stay: Developer keeps both and rebuilds it, Tester runs every check again, then the pull request is created and goes to ${mergerFirst} to merge.`,
            move: { from: "In review", to: "Pull request" },
            primary: { label: "Resolve conflict and rebuild", onClick: () => settleThenPr() },
            secondary: { label: "Not now", onClick: () => setPushConflict(false) },
          }
      : !isYours(state)
        ? null
        : state.need === "review"
          ? {
              label: "Needs your OK",
              title: `${story.title} · ready for review`,
              // Anyone on the story can review; the pull request goes to the one person with GitHub access.
              // Just rebuilt with a story that merged first ("Rebase to main", 14 Dec): what changed, and who's told.
              meta:
                touched && pr !== "open"
                  ? `Rebuilt with ${refsOf(touched.ids)}: ${touched.n} conflicts, both changes kept, and every check passed, ${refsOf(touched.ids)}’s too. Try the preview again; when it’s right, create the pull request and ${mergerName === "you" ? "you merge it" : `${mergerFirst} merges it`} on GitHub.${ownersOf(touched.ids) ? ` ${ownersOf(touched.ids)} is told then, because it changes lines ${refsOf(touched.ids)} wrote.` : ""}`
                  : `${facts.checks.line} · verified by Checker. Try the preview; when it’s right, ${pr === "open" ? `update pull request #${prNo}` : "create the pull request"} and ${mergerName === "you" ? "you merge it" : `${mergerFirst} merges it`} on GitHub.`,
              move: { from: "In review", to: "Pull request" },
              primary: { label: pr === "open" ? "Update pull request" : "Create pull request", onClick: act.createPr },
              secondary: { label: "Ask for changes", onClick: act.changes },
              handoff: { people: teammates, onSend: act.handoff },
            }
          : state.need === "planning"
            ? {
                label: "Needs your OK",
                title: "The plan is ready",
                meta: "Read it, then approve it. Nothing is built until you do.",
                move: { from: "Planning", to: "Approved" },
                primary: { label: "Approve and build", onClick: act.approve },
                secondary: { label: "Ask a question", onClick: actions.write },
                handoff: { people: teammates, onSend: act.handoff },
              }
            : state.need === "decision"
              ? null // the question card itself is the ask, with "Let the defaults stand" beside its button
              : state.need === "triage"
                ? {
                    label: "Needs a decision",
                    title: "Plan it, or cancel it",
                    primary: { label: "Move to planning", onClick: act.plan },
                    secondary: { label: "Cancel story", onClick: act.cancel },
                  }
                : { label: "Needs direction", title: "No step applies right now", meta: "Tell the agent what to do next.", secondary: { label: "Write to the agent", onClick: actions.write } };
  // While a decision waits on you (the card above, or the agent's open question), it takes the message box's place, so
  // nothing is typed past it (Shubham, 26 Nov). Writing first is a choice: "Ask something first", "Ask for changes".
  const openQuestion =
    !busy && !autoGoes && state.need === "decision" ? entries.find((e): e is Extract<ThreadEntry, { kind: "question" }> => e.kind === "question" && !e.answer) : undefined;
  const decisionKey = handedTo ? null : ask ? `ask:${ask.label}:${ask.title}` : openQuestion ? `question:${openQuestion.id}` : null;
  const docked = decisionKey !== null && writingFor !== decisionKey;
  function writeFirst() {
    setWritingFor(decisionKey);
    requestAnimationFrame(focusComposer);
  }
  const skipQuestion = state.need === "decision" && !busy ? (mainQuestion ? () => answer(mainQuestion, 0) : act.defaults) : undefined;

  // A refused button: the reason replaces the card's buttons, with a way to catch up.
  const askRefusal: AskRefusal | undefined = refusal ? { text: refusal, fix: { label: "See the change", onClick: catchUp } } : undefined;

  const send = ({ text, files: attached, rebuild: andRebuild }: { text: Segment[]; files: FileRef[]; rebuild: boolean }) => {
    setAtBottom(true);
    // Written, so a decision still waiting docks again.
    setWritingFor(null);
    // This chat is the robots'. People talk in Team (in Messages), so nothing written here goes to a person.
    add({ kind: "message", id: nextId("me"), at: "Just now", author: me, text: text.length ? text : undefined, files: attached });
    // A closed story keeps the note, but the agent doesn't answer it (statuses guide §6).
    if (state.status === "done" || state.status === "cancelled") return;
    // You only talk to the PM: it passes your note to the robot holding the story, and says so.
    const holder = state.status === "new" || state.status === "planning" ? "Asker" : "Builder";
    // While the agent holds a build, a note is read after the round; it never redirects the work (§4).
    if (job) {
      notesDuringJob.current += 1;
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `PM passes your note to ${holder} when this round ends` });
      return;
    }
    // A note, then Approved: refused if a teammate moved the story first (the note itself stays).
    if (andRebuild && pending) {
      setRefusal(refuse("rebuild it"));
      return;
    }
    add({ kind: "stage", id: nextId("stage"), at: "Just now", text: `PM passed your note to ${holder}` });
    // A note, then Approved: the change request (§5).
    if (andRebuild) {
      setRebuild(false);
      runBuild("Approved again by you · rebuild with your note");
      return;
    }
    const words = text.map((seg) => (typeof seg === "string" ? seg : seg.type === "person" ? seg.name : seg.type === "agent" ? "agent" : `hq-${seg.id}`)).join(" ");
    const built = state.status === "in_review" || state.status === "pull_request";
    // About main or the pull request: answered where the story is, never bounced to Approved.
    if (built && ABOUT_MAIN.test(words)) {
      answerAboutMain();
      return;
    }
    // Asked for a page edit, screenshots, markup or a preview: the agent does it, and the log shows it live.
    const task = taskFor(words, story, built);
    if (task) {
      runTask(task, built);
      return;
    }
    // In Thinking, a note revises the plan (§2). Open questions stay open until they're answered.
    if ((state.status === "new" || state.status === "planning") && state.need !== "decision") {
      writePlan(state.status === "new" && !state.need ? "story" : "note");
      return;
    }
    reply(
      state.status === "in_review" || state.status === "pull_request"
        ? "Thanks, I’ve read it. A note here never changes the code. To have it built, choose Ask for changes and send it again, or pick Building under Status."
        : state.need === "stuck"
          ? "Thanks, noted. To build again with it, choose Try again: a new build reads the story as it is now."
          : "Thanks, noted. I’ll take it into account and reply here if I need anything from you.",
    );
  };

  /** `run`: the PM's answer on Auto, its own recommended option. */
  const answer = (entryId: string, option: number, text?: string, run?: AutoRun) => {
    const was = entries.find((e): e is Extract<ThreadEntry, { kind: "question" }> => e.id === entryId && e.kind === "question")?.answer;
    if (run?.asked) withUndo("The PM answered with its recommended option, on Auto.");
    const updated = entries.map((e) =>
      e.id === entryId && e.kind === "question" ? { ...e, answer: { option, by: run ? AUTO_BY : data.viewer.name, at: "Just now", ...(text ? { text } : {}) }, fresh: true } : e,
    );
    setEntries(updated);
    if (entryId === mainQuestion) {
      answerRemoval(option);
      return;
    }
    if (state.need === "decision" && !updated.some((e) => e.kind === "question" && !e.answer)) {
      move({ status: "planning" });
      setActivity((a) => a.map((x): ActivityItem => (x.kind === "spec" && x.state === "waiting" ? { ...x, state: "done", detail: "Questions answered" } : x)));
      writePlan("answers");
      return;
    }
    // An answer the PM gave on Auto, changed by you after the story moved on: the work follows the new answer. Still
    // planning, the plan is rewritten with it; once it's built, it's a rebuild (the card said so before you changed it).
    if (was?.by !== AUTO_BY || run || (was.option === option && text === undefined)) return;
    if (state.status === "done" || state.status === "cancelled") return;
    if (state.status === "new" || state.status === "planning") {
      stopAgent();
      add({ kind: "stage", id: nextId("stage"), at: "Just now", text: "Answer changed by you · Asker rewrites the plan with it" });
      move({ status: "planning" });
      writePlan("answers");
      return;
    }
    withUndo(`Answer changed. Builder rebuilds ${ref} with it, then Checker checks it again.`);
    runBuild("Answer changed by you · rebuild with the new answer");
  };

  // ---- Auto takes the step (the rules are in auto.ts) ----
  /** `asked`: you pressed "Let the PM go ahead" on a step that was waiting; otherwise the PM took it by itself. */
  const runAuto = (asked: boolean) => {
    if (!autoPlan || !("go" in autoPlan)) return;
    const run: AutoRun = { asked };
    // The PM's own step: an Undo from before would take this back too, so it goes.
    if (!asked) dropUndo();
    switch (autoPlan.go) {
      case "plan":
        return actions.plan(run);
      case "approve":
        return actions.approve(run);
      case "createPr":
        return actions.createPr(run);
      case "settle":
        return pushConflict === "review" ? settleInReview(run) : settleThenPr(run);
      case "retry":
        setAutoRetried(true);
        return actions.restart(run);
      case "answer":
        return answer(autoPlan.entryId, autoPlan.option, undefined, run);
    }
  };
  // A step that arrived on Auto: seen arriving first (the robot's words are out), then the PM takes it. The latest
  // function is kept in a ref, so the wait isn't restarted by every render.
  const autoNow = useRef(() => {});
  useEffect(() => {
    autoNow.current = () => runAuto(false);
  });
  useEffect(() => {
    if (!autoGoes || busy) return;
    const t = window.setTimeout(() => autoNow.current(), AUTO_BEAT_MS);
    return () => window.clearTimeout(t);
  }, [autoGoes, busy, gateNow]);
  // On a decision that's still on screen while Auto is on: where Auto has to stop, why; where the step was already
  // waiting, what the PM would do and one button to let it.
  const autoLine: AutoLine | undefined =
    !auto || !autoPlan || busy
      ? undefined
      : "stop" in autoPlan
        ? { text: `Auto stops here: ${autoPlan.stop}.` }
        : gateStays
          ? { text: `Auto is on. The PM would ${autoPlan.would}.`, go: () => guard("let the PM go ahead", () => runAuto(true)) }
          : undefined;
  // An answer the PM gave on Auto can be changed while the story is open and no robot is mid-round.
  const autoChange: AutoChange | undefined =
    state.status === "done" || state.status === "cancelled"
      ? undefined
      : { rebuilds: state.status !== "new" && state.status !== "planning", locked: job || busy || autoGoes ? "It can be changed when the robots finish this round" : undefined };

  const copyLink = () => {
    navigator.clipboard
      .writeText(window.location.href)
      .then(() => showToast("Link copied."))
      .catch(() => showToast("Couldn’t copy the link. Copy it from the address bar."));
  };


  const suggestions = busy
    ? []
    : !autoGoes && isYours(state) && state.need
      ? (SUGGESTIONS[state.need] ?? [])
      : working
        ? (SUGGESTIONS.working ?? [])
        : [];
  // The line above the message box: what a note does from here. A note is a conversation; a status is an instruction.
  const noteHint = (() => {
    if (job === "starting") return "Approved. A note written now may only reach the next build, so write notes before approving.";
    if (job) return "The agent reads a note after this round. It won’t change the work under way.";
    switch (state.status) {
      case "new":
      case "planning":
        return "A note revises the plan. Nothing is built until you approve it.";
      case "approved":
        return state.need === "stuck" ? "A note gets a reply. To build again, choose Try again." : "A note gets a reply. The build starts when Builder picks it up.";
      case "in_progress":
        return "The agent reads a note after this round. It won’t change the work under way.";
      case "in_review":
        return busy ? "A note in review gets a reply and never changes the code." : undefined; // the Rebuild switch says it
      case "pull_request":
        return busy ? "A note gets a reply and never changes the pull request." : undefined; // the Rebuild switch says it
      default:
        return "This story is closed, so the agent won’t answer. To talk about it with your team, use Messages.";
    }
  })();

  // The PM's welcome (StoryWelcome, Shubham 30 Nov): only on a story nothing has happened on yet. It was just created or
  // imported, nobody has written in it, nothing is running, it isn't with a teammate, and it isn't a story with a kept
  // conversation. The first note, step or status change ends it, and the chat takes over.
  const welcome = state.status === "new" && !state.need && !busy && !job && !autoGoes && !handedTo && !data.thread && entries.length === initial.entries.length;
  const visitWelcome = visit && !welcome;
  // Into the chat from the first-visit welcome: at the latest (the decision docked under it), or at the first line.
  const openFromVisit = (where: "latest" | "start") => {
    openTo.current = where;
    if (where === "start") {
      // From the top, the chat mustn't follow itself down to the newest message as it appears.
      holdScroll.current = Date.now() + 1000;
      setAtBottom(false);
    } else setAtBottom(true);
    setVisit(false);
  };
  // As the chat appears after a welcome: straight to where it opens, before it shows, rather than a glide down the
  // whole conversation behind the fade. Phones scroll the page, not the chat.
  const placeChat = (el: HTMLDivElement | null) => {
    const to = openTo.current;
    const box = scrollRef.current;
    if (!el || !to || !box) return;
    openTo.current = null;
    if (box.scrollHeight > box.clientHeight) box.scrollTop = to === "start" ? 0 : box.scrollHeight;
    else window.scrollTo({ top: to === "start" ? 0 : document.documentElement.scrollHeight });
  };
  // A return visit (Shubham, 14 Dec): the chat opens where it was left (chatPlace.ts), at once, before it shows. Left at
  // the end, or with that message gone, it opens at the newest as usual. Not after a welcome: that hands over itself.
  const [backTo] = useState(() => (look.first ? undefined : chatPlaceOf(story.id)));
  const wentBack = useRef(false);
  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (wentBack.current || !backTo || welcome || !box) return;
    wentBack.current = true;
    if (!putChatAt(box, backTo)) return;
    // Where it was left counts as scrolled up: the chat doesn't follow itself down to the newest message.
    firstScroll.current = false;
    holdScroll.current = Date.now() + 1000;
    setAtBottom(false);
  }, [backTo, welcome]);
  // Kept a moment after any scroll stops (the chat's own box from 768 px, the page below it), and as the page goes.
  useEffect(() => {
    let t = 0;
    const keep = () => {
      const box = scrollRef.current;
      if (box) saveChatPlace(story.id, readChatPlace(box));
    };
    const soon = () => {
      window.clearTimeout(t);
      t = window.setTimeout(keep, 250);
    };
    document.addEventListener("scroll", soon, { capture: true, passive: true });
    window.addEventListener("pagehide", keep);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("scroll", soon, { capture: true });
      window.removeEventListener("pagehide", keep);
    };
  }, [story.id]);
  const welcomeStep = (step: WelcomeStep) => {
    // The usual first step, said as a note: in a new story a note starts the plan, so the chat shows what you asked.
    if (step === "plan") send({ text: ["Write the plan for this story"], files: [], rebuild: false });
    // The box's own file picker: the screens wait in the box and go with the note that starts the plan.
    else if (step === "screens") document.getElementById(COMPOSER_FILES_ID)?.click();
    else {
      setDetailsAsked(true);
      document.getElementById(COMPOSER_INPUT_ID)?.focus();
    }
  };

  // hq-35's demo (Shubham, 26 Nov): the live story's 17–25 Nov, replayed and handled the new way, one step at a time.
  const demoSteps: MainDemoStep[] = [
    {
      label: "You review it: “all good, update the PR”",
      live: "Live: Aakash wrote “all good pls update the pr”. Here it’s one button on the card.",
      run: () => {
        setDemoAt(1);
        act.createPr();
      },
    },
    {
      label: "hq-8 and hq-12 merge into main",
      live: "Live: Aakash asked “does it clash with main?” again and again, and got 37, 13, none and 21.",
      run: () => {
        setDemoAt(2);
        updateFromMain({ behind: [8, 12], clashes: 13 });
      },
    },
    {
      label: "You ask: “does it clash with main?”",
      live: "Live: “This story is in review, move it back to Approved”, four times.",
      run: () => {
        setDemoAt(3);
        send({ text: ["does it clash with main?"], files: [], rebuild: false });
      },
    },
    {
      label: "hq-1 merges, and GitHub refuses the update",
      live: "Live: “Ready for your review”, while PR #38 never changed.",
      run: () => {
        setDemoAt(4);
        updateFromMain({ behind: [1], clashes: 0, refused: true });
      },
    },
    {
      label: "hq-5 merges and removes the Home events list",
      live: "Live: decision #127. The PM asks only when main changes what the story needs.",
      run: () => {
        setDemoAt(5);
        askAboutRemoval();
      },
    },
  ];
  const demoWait = busy
    ? "Watch the chat and Activity…"
    : prMerge === "blocked" && state.status === "pull_request"
      ? "Press Reconnect GitHub on the card first."
      : mainQuestion
        ? "Answer the question in the chat."
        : job
          ? "Wait for the rebuild to finish."
          : undefined;

  // For the activity column: what the viewer has to decide now (its evidence says "Waiting on you"), and a
  // preview that's starting or running, whose Stop must always be on a sharp surface.
  const yours = !busy && !autoGoes && isYours(state) ? state.need : undefined;
  const runningPreview = livePreview(activity);
  // The status moves, for ⋯ and the Status section: an open pull request's move reads "Update pull request #N", and
  // with a teammate it's paused for you, Cancel too (it's on while a robot builds, but not here).
  const statusMoveList = statusMoves(state.status, state.need === "stuck")
    .map((mv) => (mv.move === "pull_request" && pr === "open" ? { ...mv, label: `Update pull request #${prNo}` } : mv))
    .filter((mv) => !handedTo || mv.move !== "cancelled");
  // What the agent suggests doing now: the decision card's main button, when it's your turn.
  const suggestedMove: StatusMove | undefined =
    busy || autoGoes || !isYours(state)
      ? undefined
      : state.need === "planning" || state.need === "stuck"
        ? "approved"
        : state.need === "review"
          ? "pull_request"
          : state.need === "triage"
            ? "planning"
            : undefined;
  // The Status section, first on the right (Shubham, 26 Nov): the five stages, where the story is, and the moves.
  // The Status tab's picker (Shubham, 26 Nov: "users are used to changing the status"): whose turn it is, said in the
  // box; what's under way, under the status; and what a note does now.
  const turn: Turn = autoGoes
    ? { kind: "working" }
    : state.need === "stuck"
      ? { kind: "stuck" }
      : // GitHub refused the update: stuck, as the card and the Pull request box say, never "waiting for Deepak to merge".
        state.status === "pull_request" && prMerge === "blocked" && !busy
        ? { kind: "stuck" }
        : // The robots at work (resolving a conflict, comparing with main): nothing is yours to do until they finish,
          // and the chat holds no card then (2 Dec: Status said "Your turn: try the preview" while they settled one).
          busy?.kind === "working"
          ? { kind: "working" }
          : isYours(state)
        ? { kind: "you" }
        : state.need && state.waitingOn
          ? { kind: "other", name: state.waitingOn.split(" ")[0] }
          : // Waiting to be merged: the status line already says "With Deepak" then (not while the robots update it).
            state.status === "pull_request" && status.turn
            ? { kind: "other", name: mergerFirst }
            : working || job === "building" || job === "verifying"
              ? { kind: "working" }
              : { kind: "none" };
  // For the Status tab's rough estimate of how long the robots still need: their run under way (the live line's phase
  // and start), or the queue before Builder picks it up.
  const robotRun: RobotRun | undefined =
    live?.kind === "working" && live.phase
      ? { phase: live.phase, since: live.since, heard: seed?.heard, quiet: seed?.quiet }
      : // Gone quiet: still its run, so the box can say how long it's been silent and offer a restart.
        seed?.stalled && !busy
        ? { phase: seed.phase, since: seed.since, heard: seed.heard, quiet: seed.quiet }
        : job === "starting" || (state.status === "approved" && !job && state.need !== "stuck")
          ? { queued: true }
          : undefined;
  const pickerDetail =
    // A finished story says how it ended; otherwise what's happening, or what the stage is waiting for.
    state.status === "done"
      ? pr === "merged"
        ? "Merged into main"
        : pr === "closed"
          ? "Closed, not merged"
          : "Nothing to merge"
      : state.status === "cancelled"
        ? "Nothing more will happen"
        : state.need === "stuck"
          ? "The preview couldn’t start" // the tag already says Stopped
          : state.status === "approved" && !job
            ? "Builder picks it up next" // the box already says Queued
            : (status.detail ??
          (state.need === "planning"
            ? "The plan is ready to read"
            : state.need === "decision"
              ? "Questions to answer before the plan"
              : state.need === "review"
                ? "Built and checked · try the preview"
                : state.need === "triage"
                  ? "Plan it, or cancel it"
                  : state.status === "new"
                    ? "Not planned yet"
                    : undefined));
  // No "what a note does" line in Status (Shubham, 26 Nov: not under the box, not here); the composer keeps it for screen
  // readers only.
  // ---- Decisions (Shubham, 26 Nov): kept for good, so a misunderstanding or a debate can be settled. People make
  // them directly (answers, approvals, messages saved as decisions); nothing here waits on an agent. ----
  const decisions = decisionsFrom(entries, savedDecisions, data.viewer.name);
  const savedIds = new Set(savedDecisions.flatMap((d) => (d.entryId && !d.replaces ? [d.entryId] : [])));
  const openQuestions = entries.flatMap((e) => (e.kind === "question" && !e.answer ? [{ id: e.id, question: e.question }] : []));
  const inChat = (id: string) => entries.some((e) => e.id === id);
  /** "See in chat": the chat scrolls to the entry and tints it. An open question waiting in the message box's place
   *  isn't in the chat itself, so it goes to the foot, where the question is. */
  const seeEntry = (id: string) => {
    setCornerOpen(false);
    setHighlight(undefined);
    requestAnimationFrame(() => {
      setHighlight(id);
      const el = document.querySelector(`[data-entry="${id}"]`);
      if (el) {
        holdScroll.current = Date.now() + 1200;
        setAtBottom(false);
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      } else {
        setAtBottom(true);
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
      }
    });
  };
  const saveDecision = (entryId: string, text: string, from: string) => {
    const id = nextId("decision");
    addDecision(story.id, { id, kind: "saved", text, by: data.viewer.name, at: "Today", ts: Date.now(), entryId, from });
    showToast("Saved as a decision. It’s listed on the right, for good.", { label: "Undo", run: () => removeDecision(story.id, id) });
  };
  const changeDecision = (d: Decision, text: string) => {
    const id = nextId("decision");
    addDecision(story.id, { id, kind: "saved", text, by: data.viewer.name, at: "Today", ts: Date.now(), entryId: d.entryId, question: d.question, replaces: d.id });
    showToast("Decision changed. The old one stays, crossed out.", { label: "Undo", run: () => removeDecision(story.id, id) });
  };
  const decisionsPanel = (boxed: boolean) => (
    <StoryDecisions decisions={decisions} open={openQuestions} onSee={seeEntry} inChat={inChat} onChange={changeDecision} boxed={boxed} />
  );
  // Everything attached in the chat, for Files; a file opens the message it came with.
  const chatFiles: ChatFile[] = entries.flatMap((e) => (e.kind === "message" && e.files ? e.files.map((file, i) => ({ key: `${e.id}-${i}`, entryId: e.id, file })) : []));
  const changeTab = (t: PanelTab) => {
    setTab(t);
    const url = new URL(window.location.href);
    if (t === "status") url.searchParams.delete("tab");
    else url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url);
  };
  /** A decision's "Read more in the plan": the Pages box (opened, if it was folded) or the Output tab, wherever the
   *  pages are at this width. */
  const openOutput = () => {
    mark("readMore");
    changeTab("output");
    if (window.matchMedia("(min-width: 1024px)").matches) {
      openSection("pages");
      requestAnimationFrame(() => document.getElementById("story-box-pages")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    } else if (window.matchMedia("(min-width: 768px) and (max-width: 1023.98px)").matches) setCornerOpen(true);
    else if (window.matchMedia("(max-width: 767.98px)").matches) {
      const fold = document.querySelector<HTMLDetailsElement>('[data-tour="fold"]');
      if (fold) {
        fold.open = true;
        fold.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    }
  };
  // Output: what's running and what was made, then the files attached after the story was written (the story's own
  // files are in Story details).
  const outputFiles = chatFiles.filter((f) => f.entryId !== storyEntry?.id);
  // No Story tab (Shubham, 27 Nov): what was written opens in Story details, from the title. Output is always there: its
  // parts are defined up front and say what's in them or when it comes (Shubham, 27 Nov).
  const shownTabs: PanelTab[] = ["status", "output", "history"];
  const openTab: PanelTab = shownTabs.includes(tab) ? tab : "status";
  // A tab you're not on says when it needs you, or while something is being made there.
  const tabDots: Partial<Record<PanelTab, "yours" | "busy">> = {
    status: yours ? "yours" : undefined,
    output: anyWorking(activity) ? "busy" : undefined,
  };
  // What the right-hand side holds, in this order: today's status, what's been decided (Shubham, 26 Nov: both, the
  // first thing you see), what was made, and the history. `boxed`: from 1024 px each is a white box of its own that
  // folds (Shubham, 27 Nov); below that they're the tabs' contents.
  const statusPicker = (boxed: boolean) => (
    <StatusPicker
      status={state.status}
      need={state.need}
      turn={turn}
      // The conflict card in the chat is your turn now, not trying the preview (2 Dec: the two said different things).
      todo={pushConflict && state.status === "in_review" ? "resolve the conflict with main" : undefined}
      detail={pickerDetail}
      robotRun={robotRun}
      dot={status.dot}
      moves={statusMoveList}
      // Not twice: while the decision is showing in the chat, the chat holds its button.
      suggested={docked ? undefined : suggestedMove}
      suggestedLabel={ask?.primary?.label}
      locked={locked}
      questions={openQuestions.length}
      merger={mergerFirst === "you" ? "You" : mergerFirst}
      onMove={changeStatus}
      boxed={boxed}
    />
  );
  const outputs = (boxed: boolean) => (
    <StoryRail
      activity={activity}
      status={state.status}
      yours={yours}
      restartInChat={state.need === "stuck"}
      preview={preview}
      onSoon={(m) => showToast(m)}
      files={outputFiles}
      onOpenFile={seeEntry}
      pullRequest={
        <PullRequestBox
          repo={repoName}
          state={prState}
          number={prNo}
          confirmed={prState === "none" ? undefined : (prConfirm ?? prConfirmedInThread)}
          built={state.status === "in_review" || state.status === "pull_request" || state.status === "done"}
          locked={locked}
          onState={setPrState}
          onPush={pushPr}
          boxed={boxed}
          code={codeRowsOf(activity).length ? <CodeRows items={activity} yours={yours} restartInChat={state.need === "stuck"} preview={preview} onSoon={(m) => showToast(m)} /> : undefined}
          going={codeSignal(activity)}
        />
      }
      boxed={boxed}
    />
  );
  const historyList = <HistoryList entries={entries} onSee={seeEntry} />;
  // Below 1024 px (the tablet's corner card, the phone's fold) they're tabs (Shubham, 26 Nov), so the fold stays short:
  // Status with the decisions under it, Output, History.
  const panelTabs = () => (
    <PanelTabs
      tab={openTab}
      shown={shownTabs}
      onTab={changeTab}
      dots={tabDots}
      bodyClassName="pt-4"
      content={{
        status: (
          <div className="flex flex-col gap-6 px-1">
            {statusPicker(false)}
            <div className="border-t border-border pt-4">{decisionsPanel(false)}</div>
          </div>
        ),
        // No side padding of its own: the rows reach the edges, so a preview's line keeps one row.
        output: outputs(false),
        history: <div className="px-1">{historyList}</div>,
      }}
    />
  );
  // From 1024 px there are no tabs: a link to one (?tab=output, ?tab=history) scrolls to its box instead, once.
  const arrivedOn = useRef<PanelTab | null>(openTab);
  useEffect(() => {
    if (!wide || !arrivedOn.current) return;
    if (arrivedOn.current !== "status") document.getElementById(`story-box-${arrivedOn.current}`)?.scrollIntoView({ block: "start" });
    arrivedOn.current = null;
  }, [wide]);
  // The way back and ⋯ (one of each: they sit over the chat below 1024 px and at the top of the right-hand side from it).
  const backLink = (
    <Tip label="All stories">
      <a href="/stories" aria-label="All stories" className={`${ICON_BTN} -ml-2`}>
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.75} />
      </a>
    </Tip>
  );
  const moreMenu = (
    // ⋯ (DESIGN.md §4.5): Story details, Previous, Next and Copy link, then the status moves. The everyday next step is
    // the chat's decision.
    <StatusMenu
      links={[
        { label: "Story details", icon: FileText, onSelect: () => openDetails() },
        { label: smart ? "Previous that needs you" : "Previous story", icon: ChevronLeft, hint: prev ? storyRef(prev.id) : undefined, disabled: !prev, onSelect: () => prev && window.location.assign(`/stories/${storyRef(prev.id)}`) },
        { label: smart ? "Next that needs you" : "Next story", icon: ChevronRight, hint: next ? storyRef(next.id) : undefined, disabled: !next, onSelect: () => next && window.location.assign(`/stories/${storyRef(next.id)}`) },
        { label: "Copy link", icon: LinkIcon, onSelect: copyLink },
      ]}
      moves={statusMoveList}
      locked={locked}
      onMove={changeStatus}
      onCatchUp={catchUp}
      storyLabel={ref}
    />
  );


  // ---- hq-100's demo: the whole story, start to end (journey.ts) ----
  // Each step is done when it has happened, however it happened: played from the strip, or done with the page's own
  // button. What has happened is read from the chat's status lines (they're only ever added to) and the page's state.
  // A step whose moment has passed (a note during a build that's over) counts as done too, so the strip never waits on
  // something that can't come.
  const stageLines = entries.flatMap((e) => (e.kind === "stage" ? [e.text] : []));
  const firstSaid = (re: RegExp) => stageLines.findIndex((t) => re.test(t));
  const lineSaid = (re: RegExp) => firstSaid(re) >= 0;
  /** `b` was said after `a` was. */
  const saidAfter = (a: RegExp, b: RegExp) => {
    const i = firstSaid(a);
    return i >= 0 && stageLines.some((t, j) => j > i && b.test(t));
  };
  const { conflict: dm1, upkeep: dm2, refused: dm3 } = DEMO_MERGES;
  // "Esha’s hq-34 merged into main" since 14 Dec: the line names whose story it was.
  const merged1 = new RegExp(`(^|’s )hq-${dm1.id} merged into main`);
  const demoQuestion = entries.find((e): e is Extract<ThreadEntry, { kind: "question" }> => e.kind === "question" && e.number === DEMO_QUESTION.number);
  const planned = state.status !== "new" && state.status !== "planning";
  const prMade = pr !== "none";
  // The change's pull request update: after the build that stopped (an update before it, from the Pull request box,
  // isn't this chapter's, so it can't skip Try again, Auto and Manual).
  const prUpdated = saidAfter(/^Builder stopped/, /^Pull request updated by /);
  const ended = state.status === "done" || state.status === "cancelled";

  // ---- hq-26's demo ("Rebase to main", Shubham, 14 Dec): two stories change the same lines. In his example Ajay's
  // story merged first and Vijay's was in review; here Skye's hq-25 merges and hq-26 is yours. Each step is done once
  // it has happened, from the strip or with the page's own buttons. ----
  const other26 = ownerFirstOf(25) ?? "Its owner";
  const hq26Steps: MainDemoStep[] = [
    {
      label: `${mergerFirst === "you" ? "You merge" : `${mergerFirst} merges`} ${other26}’s hq-25 into main`,
      live: `${other26} plays Ajay, you play Vijay. Before, nothing showed until you pressed Create pull request.`,
      run: () => mergedUnder(25, 6),
    },
    {
      label: "You press Resolve conflict and rebuild",
      live: "Both sides are kept, hq-25’s checks run too, and the preview gets both changes. You stay in review.",
      run: () => settleInReview(),
    },
    {
      label: "You try it, then create the pull request",
      live: `${other26} is told, because it changes lines hq-25 wrote. ${mergerFirst === "you" ? "You merge" : `${mergerFirst} merges`} it as usual.`,
      run: () => act.createPr(),
    },
  ];
  const hq26At = prMade ? 3 : lineSaid(/^Brought in hq-25/) ? 2 : lineSaid(/hq-25 merged into main/) ? 1 : 0;
  const hq26Wait = busy ? "Watch the chat and the Pull request box…" : undefined;
  const reviewed = lineSaid(merged1) || prMade;
  const storyPreview = activity.find((x) => x.kind === "preview" && x.scope !== "app" && x.state === "done");
  const appPreview = activity.find((x) => x.kind === "preview" && x.scope === "app");
  const lastReport = [...entries].reverse().find((e): e is Extract<ThreadEntry, { kind: "message" }> => e.kind === "message" && e.author.kind === "agent" && Boolean(e.report));
  const asked = (text: string) => entries.some((e) => e.kind === "message" && e.author.kind === "person" && e.text?.join("") === text);
  const note = (text: string, andRebuild = false) => send({ text: [text], files: [], rebuild: andRebuild });
  const journeyDone: Record<string, boolean> = {
    details: Boolean(seen.details) || state.status !== "new" || lineSaid(/^PM passed your note to Asker/),
    plan: state.status !== "new" || lineSaid(/^PM passed your note to Asker/),
    readmore: Boolean(seen.readMore) || Boolean(demoQuestion?.answer) || planned,
    answer: Boolean(demoQuestion?.answer) || planned,
    spec: activity.some((x) => x.kind === "spec" && x.detail === "Edited with your note") || planned,
    handoff: lineSaid(/^Sent to /) || planned,
    takeback: (lineSaid(/^Sent to /) && !handedTo) || planned,
    approve: planned,
    note: lineSaid(/^PM passes your note to Builder/) || lineSaid(/^Verified by Checker/),
    preview: Boolean(seen.preview) || reviewed,
    shots: activity.some((x) => x.kind === "screenshots" && x.device === "mobile" && x.state === "done") || reviewed,
    whole: Boolean(seen.app) || reviewed,
    save: savedDecisions.length > 0 || reviewed,
    main1: reviewed,
    // Settled while in review (14 Dec), or on the way to the pull request after "Not now".
    settle: lineSaid(new RegExp(`^Brought in hq-${dm1.id}`)) || prMade,
    createpr: prMade,
    changes: saidAfter(/^Pull request created by/, /^Approved again by /) || ended,
    retry: (lineSaid(/^Builder stopped/) && state.need !== "stuck") || prUpdated || ended,
    auto: auto || prUpdated || ended,
    // On Auto the PM takes it by itself once the build is checked; if the build was already checked when Auto came on,
    // the card offers "Let the PM go ahead", which this plays. On Manual it's the card's own button.
    autopr: prUpdated || ended,
    manual: (!auto && prUpdated) || lineSaid(new RegExp(`^hq-${dm2.id} merged`)) || ended,
    main2: lineSaid(new RegExp(`^hq-${dm2.id} merged`)) || ended,
    ask: asked(DEMO_NOTES.aboutMain) || lineSaid(new RegExp(`^Brought in hq-${dm3.id}`)) || ended,
    refused: prMerge === "blocked" || lineSaid(/GitHub refused the update/) || ended,
    reconnect: lineSaid(/^GitHub reconnected/) || ended,
    merged: state.status === "done",
  };
  const journeyView = JOURNEY.map((w) => ({
    key: w.key,
    chapter: w.chapter,
    label: words(w.label, prNo),
    look: words(w.look, prNo),
    done: played.includes(w.key) || Boolean(journeyDone[w.key]),
  }));
  const journeyIdx = journeyView.findIndex((v) => !v.done);
  const journeyAt = journeyIdx === -1 ? journeyView.length : journeyIdx;
  const journeyStep = JOURNEY[journeyAt];
  // The robots are at work: the next step waits for them, unless it's one played while they work.
  const robotsAtWork = Boolean(busy) || Boolean(job) || autoGoes;
  const journeyWait =
    journeyStep && robotsAtWork && !journeyStep.during ? (journeyStep.key === "autopr" && auto ? "Watch: the PM takes this step itself." : "Watch the chat and the right side.") : undefined;
  // What each step does when it's played: the same as the page's own button. Made only when Play is pressed.
  const playJourney = () => {
    if (!journeyStep) return;
    const run: Record<string, () => void> = {
      details: openDetails,
      plan: () => welcomeStep("plan"),
      readmore: openOutput,
      answer: () => demoQuestion && answer(demoQuestion.id, DEMO_QUESTION.recommended?.option ?? 0),
      spec: () => note(DEMO_NOTES.spec),
      handoff: () => act.handoff("S"),
      takeback: act.takeBack,
      approve: act.approve,
      note: () => note(DEMO_NOTES.duringBuild),
      preview: () => storyPreview && preview.start(storyPreview.id),
      shots: () => note(DEMO_NOTES.screenshots),
      whole: () => appPreview && preview.start(appPreview.id),
      save: () => lastReport && saveDecision(lastReport.id, plainText(lastReport.text, lastReport.report), "the agent"),
      main1: () => mergedUnder(dm1.id, dm1.clashes),
      settle: () => settleInReview(),
      createpr: act.createPr,
      changes: () => note(DEMO_NOTES.change, true),
      retry: act.restart,
      auto: () => pickMode("auto"),
      autopr: () => (autoLine?.go ? autoLine.go() : act.createPr()),
      manual: () => pickMode("manual"),
      main2: () => updateFromMain({ behind: [dm2.id], clashes: dm2.clashes }),
      ask: () => note(DEMO_NOTES.aboutMain),
      refused: () => updateFromMain({ behind: [dm3.id], clashes: 0, refused: true }),
      reconnect: sendToGitHub,
      merged: mergedOnGitHub,
    };
    setPlayed((p) => [...p, journeyStep.key]);
    run[journeyStep.key]?.();
  };
  const restartJourney = () => {
    resetJourney(story.id);
    window.location.reload();
  };

  return (
    <Tooltip.Provider delayDuration={400} skipDelayDuration={200}>
      {/* Desktop: Ask PM's frame (Shubham, 25 Nov). A soft wash behind floating cards, cool at the top left and warm at
          the bottom right; the chat with the agent is the main card and fills the rest of the screen (23 Nov). No
          stories list beside it (Shubham, 26 Nov): ← goes to the board, and ⋯ has Previous and Next. The activity is always in view from 1024 px, a card on the right like Ask's side panel (Shubham, 25 Nov: "don't
          hide it"); at 768–1023 px it opens from the icon in the header's corner, over the chat. The chat scrolls on
          its own, and the message box stays pinned under the conversation. `relative` makes the frame hold everything
          absolutely positioned inside it (screen-reader text too), so nothing can stretch the page past the window.
          Phones scroll as one white page, the activity folded under "Activity". */}
      {/* The wash's two colours follow Manual | Auto (Shubham, 30 Nov; src/components/mode/mode.css): blue and orange
          on Auto, soft greys on Manual. Here all of it is 1.5% darker than elsewhere (Shubham, 1 Dec, picked from 1%, 1.5%
          and 2% side by side: "so the white cards will be visible and pop out more"): --wash-base under the colours, and the
          colours mixed with 1.5% black, so it still fades between the modes. The dashboard and Ask PM paint their own,
          as they were. */}
      <main
        id="main"
        className="md:relative md:flex md:h-[calc(100dvh-var(--bar-h))] md:overflow-hidden md:p-2 md:[background:radial-gradient(60%_55%_at_0%_0%,color-mix(in_srgb,var(--wash-cool,var(--wash-auto-cool))_98.5%,black)_0%,transparent_70%),radial-gradient(55%_60%_at_100%_100%,color-mix(in_srgb,var(--wash-warm,var(--wash-auto-warm))_98.5%,black)_0%,transparent_72%),var(--wash-base)] lg:p-4"
      >
        {/* The activity column's one announcement line: finishes only (the chat already says when work starts). */}
        <p role="status" className="sr-only">
          {said}
        </p>
        {/* The builder: the conversation where the story is planned, built and changed. White on the wash with no outline,
            like the boxes beside it (Shubham, 30 Nov; DESIGN.md §3.5: one way of setting things apart at a time). */}
        <div className="px-4 pt-4 pb-6 md:flex md:min-h-0 md:min-w-0 md:flex-1 md:flex-col md:overflow-hidden md:rounded-card md:bg-card md:p-0">
          {/* One quiet row across the top of the card, like Ask PM's title row (Shubham, 25 Nov: simpler): the way back,
              the story's name with its ID and its status (said once, here), then ⋯, which also holds Previous, Next and
              Copy link. Phones: the way back, the status and the buttons, then the name on its own row. */}
          {/* One quiet row across the top of the chat (Shubham, 26 Nov: the story's name, ID and status stay here, over
              the chat, at every width): the way back, the name with its ID and status, then ⋯. Phones: the way back, the
              status and ⋯, then the name on its own row. */}
          <header className="flex flex-none flex-wrap items-center gap-x-2 gap-y-1.5 md:px-5 md:py-3 lg:h-14 lg:flex-nowrap lg:py-0">
            {backLink}
            {/* The name opens Story details: the title in full and everything that was written (Shubham, 26 Nov). */}
            <h1 className="order-3 m-0 flex min-w-0 basis-full text-xl font-semibold tracking-title text-foreground lg:order-none lg:basis-auto">
              {/* The full name stays in the tooltip, as wherever a title is cut (DESIGN.md §3.2). */}
              <Tip
                side="bottom"
                label={
                  <>
                    {story.title}
                    <span className="mt-0.5 block text-on-inverse/70">Open story details</span>
                  </>
                }
              >
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => openDetails()}
                  // A soft highlight behind the title on hover, no underline (Shubham, 27 Nov).
                  className={`${TAP} -mx-1.5 min-w-0 rounded-lg px-1.5 text-left transition-colors duration-(--duration-instant) hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary lg:truncate`}
                >
                  {story.title}
                </button>
              </Tip>
            </h1>
            <span className="inline-flex h-5 flex-none items-center rounded-md bg-field px-1.5 font-mono text-xs text-muted-foreground">{ref}</span>
            <StatusBadge status={state.status} detail={status.detail ?? status.turn} dot={status.dot} turn={turn} need={state.need} robotRun={robotRun} />
            <span aria-hidden="true" className="hidden flex-1 lg:block" />
            <span className="ml-auto flex flex-none items-center gap-1 lg:ml-0">
              {moreMenu}
              {/* 768–1023 px, where there's no room for the card beside the chat: one icon in the corner that lights up
                  while something is happening and opens into the same tabs, over the chat. */}
              <span className="ml-1 flex max-md:hidden lg:hidden">
                <ActivityCorner
                  items={activity}
                  yours={yours}
                  open={cornerOpen}
                  onOpenChange={setCornerOpen}
                >
                  <div className="pt-1">{panelTabs()}</div>
                </ActivityCorner>
              </span>
            </span>
          </header>

          {!wide && (
            <details data-tour="fold" className="group peer mt-3 rounded-xl border border-border-card px-4 md:hidden">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden">
                <ActivitySummary items={activity} yours={yours} />
              </summary>
              <div className="pt-1 pb-4">{panelTabs()}</div>
            </details>
          )}
          {/* Phones, with Activity closed: a running preview's Stop stays one tap away. */}
          {runningPreview && (
            <div className="mt-2 flex h-12 items-center rounded-xl border border-border-card bg-card pr-1.5 pl-3 peer-open:hidden md:hidden">
              <PreviewRow item={runningPreview} preview={preview} onSoon={(m) => showToast(m)} />
            </div>
          )}

          {/* Under the header: the conversation with the agent. */}
          <div className="md:relative md:flex md:min-h-0 md:min-w-0 md:flex-1">
          {/* data-tour: the first-visit tour (StoryTour) points at these parts. */}
          <section aria-label="Conversation" data-tour="chat" className="mt-3 flex min-w-0 flex-1 flex-col md:mt-0 md:min-h-0">
            {/* hq-35's demo: a slim strip at the top of the chat, covering nothing. */}
            {story.id === 35 && (
              <div className={`mb-1 flex-none md:pt-3 ${BOX_COLUMN}`}>
                <MainDemo steps={demoSteps} at={demoAt} wait={demoWait} />
              </div>
            )}
            {/* hq-26's demo: two stories change the same lines ("Rebase to main"), then what the other owner gets. */}
            {story.id === 26 && (
              <div className={`mb-1 flex-none md:pt-3 ${BOX_COLUMN}`}>
                <MainDemo
                  title="Demo · two stories, the same lines"
                  steps={hq26Steps}
                  at={hq26At}
                  wait={hq26Wait}
                  end={toldNotice ? `${other26} got this notice:` : undefined}
                />
                {toldNotice && (
                  // The row as it shows in Skye's Notifications, under Updates: white on the white chat, so a hairline.
                  <ul aria-label={`What ${other26} gets in Notifications`} className="m-0 mt-1.5 list-none rounded-2xl bg-card p-0 ring-1 ring-border">
                    <NoticeRow n={toldNotice} unread onOpen={(e) => e.preventDefault()} />
                  </ul>
                )}
              </div>
            )}
            {/* hq-100's demo: the whole story, start to end, in a slim strip at the top of the chat. */}
            {journey && (
              <div className={`mb-1 flex-none md:pt-3 ${BOX_COLUMN}`}>
                <JourneyDemo steps={journeyView} at={journeyAt} wait={journeyWait} onPlay={playJourney} onRestart={restartJourney} />
              </div>
            )}
            {/* A teammate changed this story: one banner, until you've seen it. */}
            {banner && (
              <div className={`mb-1 flex-none ${COLUMN}`}>
                <TeammateBanner change={banner} onSee={seeChange} onDismiss={() => setBanner(null)} />
              </div>
            )}
            <div className="relative flex min-h-0 flex-1 flex-col">
            {/* Older messages fade out under the box's header, as newer ones do under the message box. */}
            <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 z-(--z-sticky) hidden h-6 md:block ${chat.fadeTop}`} />
            <div
              ref={scrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
              }}
              className={`md:min-h-0 md:flex-1 md:overflow-y-auto ${chat.transcript}`}
            >
              {/* The scroll area is the whole sheet, so the wheel works anywhere over it; the messages sit in the reading
                  column and bubbles keep their own width. Always readable: a decision is a card at the end of the
                  chat, never in front of it (Shubham, 25 Nov). */}
              {/* The PM's welcome (StoryWelcome.tsx), or the chat. A story nothing has happened on opens on its welcome, and
                  the first note, step or move hands it to the chat; a story with a conversation opens on the first-visit
                  welcome once per person. The welcome lifts away, then the conversation fades in where it was. Only
                  opacity on the chat's side: a transform there would hold its popovers. One steady wrapper around them,
                  so the watcher that keeps the newest words in view keeps watching after the swap. */}
              <div className="flex min-h-full flex-col">
              <AnimatePresence initial={false} mode="wait">
              {welcome || visitWelcome ? (
                <motion.div
                  key={welcome ? "welcome" : "visit"}
                  className="flex flex-1 flex-col"
                  exit={reduce ? { opacity: 0, transition: { duration: 0.1 } } : { opacity: 0, y: -12, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
                >
                  {welcome ? (
                    <StoryWelcome
                      brief={brief}
                      viewerFirst={viewerFirst}
                      mine={ownerInitials === data.viewer.initials}
                      onStep={welcomeStep}
                      onReadStory={() => openDetails()}
                    />
                  ) : (
                    <StoryVisitWelcome
                      brief={brief}
                      viewerFirst={viewerFirst}
                      mine={ownerInitials === data.viewer.initials}
                      status={state.status}
                      need={state.need}
                      turn={turn}
                      robotRun={robotRun}
                      merged={pr === "merged"}
                      checks={facts.checks.line}
                      prOpen={pr === "open"}
                      merger={mergerName === "you" ? "you" : mergerFirst}
                      question={openQuestion ? { text: openQuestion.question, count: openQuestions.length, fallback: openQuestion.fallback } : undefined}
                      waiting={ask}
                      onOpen={openFromVisit}
                      onReadStory={() => openDetails()}
                    />
                  )}
                </motion.div>
              ) : (
              <motion.div key="thread" ref={placeChat} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: reduce ? 0.15 : 0.3, ease: [0.2, 0, 0, 1] } }} className={`pt-3 ${COLUMN}`}>
                <StoryThread
                  entries={entries}
                  stories={data.stories}
                  viewerInitials={data.viewer.initials}
                  people={data.people}
                  live={live}
                  ask={ask}
                  refusal={askRefusal}
                  onAnswer={answer}
                  onSkipQuestion={skipQuestion}
                  onReadMore={openOutput}
                  highlight={highlight}
                  storyCard={storyCard}
                  onReadStory={() => openDetails()}
                  // On Auto the PM is about to take the step: an open question isn't offered for the moment it takes.
                  docked={docked || autoGoes}
                  auto={autoLine}
                  autoChange={autoChange}
                  onSaveDecision={saveDecision}
                  savedIds={savedIds}
                />
              </motion.div>
              )}
              </AnimatePresence>
              </div>
            </div>

            {/* While the first-visit welcome shows, its buttons are the way in: the decision docks here once you're in. */}
            <AnimatePresence initial={false}>
            {!visitWelcome && (
            <motion.div
              key="box"
              data-tour="box"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: reduce ? 0.15 : 0.25, delay: reduce ? 0 : 0.1, ease: [0.2, 0, 0, 1] } }}
              className={`sticky bottom-0 z-(--z-shell) flex-none bg-card pt-2 pb-4 ${BOX_COLUMN}`}
            >
              {/* `z-(--z-shell)`: above anything raised inside the messages (a message's "Save as decision", a tap area), which
                  would otherwise show through the box as the chat scrolls under it on a phone. */}
              {/* Messages fade out as they pass under the box. */}
              <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 -top-10 h-10 ${chat.fade}`} />
              {!atBottom && (
                <button
                  type="button"
                  onClick={() => {
                    setAtBottom(true);
                    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
                  }}
                  className={`absolute -top-12 left-1/2 z-(--z-sticky) inline-flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full border border-border-card bg-card px-3 text-sm font-medium ${TAP_AREA} ${chat.enter}`}
                >
                  <ArrowDown aria-hidden="true" size={14} strokeWidth={2} />
                  Jump to latest
                </button>
              )}
              {/* The message box, the decision in its place, or who it's with: one gives way to the next with a cross-fade
                  (Shubham, 27 Nov: everything that opens should be smooth). The one leaving is lifted out (popLayout) and
                  fades where it was; the decision brings its own rise (DecisionDock). Nothing moves on the first paint. */}
              <AnimatePresence initial={false} mode="popLayout">
              {handedTo ? (
                // Sent to a teammate: the message box gives way to who has it, until they act or you take it back.
                <motion.div key="handed" {...(reduce ? SWAP_FADE : SWAP)}>
                  {/* Narrow screens: the words get the row, and Take it back goes under them, full width. */}
                  <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2.5 rounded-card border border-border-card bg-background py-2.5 pr-2.5 pl-4 max-sm:p-3">
                    <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
                      <PersonAvatar initials={handedTo.initials} size={24} />
                      <p className="m-0 min-w-0 flex-1 text-sm text-foreground">
                        <span className="font-medium">With {handedTo.name}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          · paused for you until {handedFirst} {HANDOFF[handedTo.need]?.until ?? "acts"}
                        </span>
                      </p>
                    </div>
                    <button type="button" onClick={act.takeBack} className={`${BTN_SECONDARY} max-sm:w-full`}>
                      Take it back
                    </button>
                  </div>
                </motion.div>
              ) : docked ? (
                <motion.div key={`dock:${decisionKey}`} exit={SWAP.exit}>
                  <DecisionDock seen={decisionKey ?? undefined} ask={ask} question={openQuestion} refusal={askRefusal} auto={autoLine} onAnswer={answer} onSkip={skipQuestion} onWrite={actions.write} onReadMore={openOutput} />
                </motion.div>
              ) : (
              <motion.div key="box" {...(reduce ? SWAP_FADE : SWAP)}>
                {/* Writing first, with a decision still waiting: the way back to it. */}
                {decisionKey && (
                  <button
                    type="button"
                    onClick={() => {
                      // Back without writing: whatever "Ask for changes" switched on goes off again.
                      setRebuild(false);
                      setWritingFor(null);
                    }}
                    className="mb-2 inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-hover hover:text-foreground"
                  >
                    <ArrowLeft aria-hidden="true" size={12} strokeWidth={2} />
                    Back to the decision
                  </button>
                )}
                <StoryComposer
                  storyId={story.id}
                  people={data.people}
                  stories={data.stories}
                  canRebuild={(state.status === "in_review" || state.status === "pull_request") && !busy}
                  rebuild={rebuild}
                  onRebuildChange={setRebuild}
                  suggestions={suggestions}
                  // The suggested next message, faint in the empty box, Tab to use it (Shubham, 27 Nov: as Claude does).
                  // Only once the robot is done (its reply written in), never while it reads or works.
                  suggestFrom={
                    // The welcome's steps are the suggestions while it shows.
                    working || welcome
                      ? null
                      : { status: state.status, need: state.need, waitingOn: state.waitingOn, entries, viewerInitials: data.viewer.initials, prNo, merger: mergerFirst }
                  }
                  hint={noteHint}
                  placeholder={welcome && detailsAsked ? "Who it’s for, and what done looks like…" : undefined}
                  viewerName={data.viewer.name}
                  onSend={send}
                />
              </motion.div>
              )}
              </AnimatePresence>
            </motion.div>
            )}
            </AnimatePresence>
            </div>
          </section>
          </div>
        </div>

        {/* Beside the chat from 1024 px: white boxes on the page's wash, one under the other, in place of one tall card
            with tabs (Shubham, 27 Nov: "the status as a first white box, then Decisions, then pages in a second box, then
            preview", and "Decisions is also a separate part, and for all the sections there will be a collapsible
            icon"). Every section is a box of its own with a fold icon (PanelSection): Status, Decisions, then what was
            made (Pages, Preview, Code, Files), then History. As wide as Ask PM's side panel (300 px, 320 px from 1280);
            the column scrolls, its top in line with the chat card's. No Team here (Shubham, 26 Nov): people talk in
            Messages. */}
        {wide && (
          <aside data-tour="panel" aria-label="Status, decisions, output and history" className="hidden w-75 flex-none lg:ml-4 lg:flex xl:w-80">
            {/* `relative` keeps the rows' screen-reader text inside the scroll area. */}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto">
              {statusPicker(true)}
              {decisionsPanel(true)}
              {outputs(true)}
              <PanelSection id="history" title="History" boxed>
                <div className="mt-2">{historyList}</div>
              </PanelSection>
            </div>
          </aside>
        )}
      </main>

      <Toast toast={toast} onDismiss={dismissToast} offsetRight="0px" />
      <CancelStoryDialog
        open={confirmCancel}
        onClose={closeConfirm}
        onConfirm={cancelRunning}
        storyLabel={ref}
        consequence="Builder stops and this build is thrown away."
      />
      {/* A first visit, as a new person sees it (Shubham, 26 Nov): on hq-28, the first story in Planning, once a session. */}
      {!look.tourHeld && <StoryTour storyId={story.id} storyRef={ref} wide={wide} need={state.need} onStart={() => changeTab("status")} />}
      <StoryDetails
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        brief={brief}
        badge={<StatusBadge status={state.status} detail={status.detail ?? status.turn} dot={status.dot} turn={turn} need={state.need} robotRun={robotRun} />}
        stories={data.stories}
        onWriteNote={() => {
          setDetailsOpen(false);
          writeFirst();
        }}
      />
      {demo && teammate && (
        <TeammateDemo
          who={mateFirst}
          present={present}
          onPresence={setPresent}
          onMove={teammateMove}
          waiting={Boolean(pending)}
          canPlan={state.status !== "new" && state.status !== "planning"}
          locked={job === "building" || job === "verifying"}
        />
      )}
    </Tooltip.Provider>
  );
}
