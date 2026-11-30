import type { ReactNode } from "react";
import {
  ArrowRight,
  CircleCheck,
  CirclePlus,
  CircleSlash,
  ClipboardList,
  Clock,
  Download,
  Eye,
  Forward,
  GitBranch,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  Hammer,
  Hourglass,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { PersonAvatar } from "@/components/dashboard/PersonAvatar";

// The chat's three kinds of small line (Shubham, 30 Nov, on hq-28: "a different design style for all three … decide
// one pattern and it should apply for all"). One pattern: all three start at the words' column, at 12 px, with a 12 px
// mark first (a box, where there is one, hangs 8 px out so the marks line up), and each looks like what it is:
// - Done (a robot's finished run, StoryThread's Fold): an outlined capsule, because it opens. DESIGN.md §7.1: an
//   outline is a button. A green tick, what it did, a hairline, how long it took in ink, and a chevron.
// - Happened (a stage change, a hand-off, a pull request): a plain line with no box. Its kind's icon (a stage uses the
//   status track's own icon), muted words, and the people and robots in it in ink.
// - Now (the state at the chat's foot: waiting on someone, with someone, queued, finished): a filled pill like a status
//   tag (§7.12), in ink, with the face of whoever it's waiting on.
// Colour only where it means something (§2.7): green for a finished run and for this story's merge.

export type Person = { name: string; initials: string };

type Kind = { when: RegExp; icon: LucideIcon; green?: boolean };

/** What happened, by its words: the first that fits gives the icon. */
const HAPPENED: Kind[] = [
  { when: /^Sent to /, icon: Forward },
  { when: /^Taken back /, icon: Undo2 },
  { when: /created this story/, icon: CirclePlus },
  { when: /^Imported /, icon: Download },
  { when: /^Cancelled/, icon: CircleSlash },
  // Another story merged into main moves main on; only this story's own merge is green.
  { when: /merged into main · the PM is bringing/, icon: GitBranch },
  { when: /merged on GitHub/, icon: GitMerge, green: true },
  { when: /closed without merging/, icon: GitPullRequestClosed },
  { when: /conflict|^Brought in|^Main moved on|^Compared with main|^Settling/i, icon: GitBranch },
  { when: /^GitHub reconnected/, icon: RefreshCw },
  { when: /^Pull request|pull request #/i, icon: GitPullRequest },
  { when: /^Verified|checks passed/, icon: ShieldCheck },
  { when: /\bnote\b/, icon: MessageSquare },
  { when: /^Marked Done/, icon: CircleCheck },
  { when: /In review/, icon: Eye },
  { when: /started building|^Rebuilt/, icon: Hammer },
  { when: /^Plan\b|Planning/, icon: ClipboardList },
];

/** The state now, by its words. */
const NOW: Kind[] = [
  { when: /merged into main/, icon: GitMerge, green: true },
  { when: /^Cancelled|^Closed/, icon: CircleSlash },
  { when: /^Done/, icon: CircleCheck },
  { when: /^Queued/, icon: Clock },
  { when: /^Nothing has been planned|^Back in planning/, icon: ClipboardList },
];

/** The robots, by name: who did it reads in ink like a person does. */
const ROBOTS = ["Builder", "Checker", "Developer", "Tester", "PM"];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The words, with each person's and robot's name in ink, and in a pill a face before a person's name. */
function named(text: string, people: Person[], faces: boolean): ReactNode[] {
  // A first name on its own ("With Deepak to check and merge") counts too, when only one person has it.
  const first = (p: Person) => p.name.split(" ")[0];
  const firsts = people.filter((p) => people.filter((q) => first(q) === first(p)).length === 1).map(first);
  const names = [...new Set([...people.map((p) => p.name), ...firsts, ...ROBOTS])].filter(Boolean).sort((a, b) => b.length - a.length);
  const re = new RegExp(`\\b(${names.map(escape).join("|")})\\b`, "g");
  return text.split(re).map((part, i) => {
    if (i % 2 === 0) return part;
    const person = faces ? people.find((p) => p.name === part || first(p) === part) : undefined;
    return (
      <span key={i} className={`text-[var(--tx)] ${person ? "inline-flex items-center gap-1 align-middle" : ""}`}>
        {person && <PersonAvatar initials={person.initials} />}
        {part}
      </span>
    );
  });
}

/** A happened line's 12 px mark, as tall as the line. */
export function HappenedMark({ text }: { text: string }) {
  const kind = HAPPENED.find((k) => k.when.test(text));
  const Icon = kind?.icon ?? ArrowRight;
  return (
    <span aria-hidden="true" className="flex h-4 w-3 flex-none items-center justify-center">
      <Icon size={12} strokeWidth={2} className={kind?.green ? "text-[var(--green)]" : ""} />
    </span>
  );
}

/** A happened line's words, its people and robots in ink. */
export const HappenedWords = ({ text, people }: { text: string; people: Person[] }) => <>{named(text, people, false)}</>;

/** The state now, as a filled pill: its icon, then the words in ink with the face of anyone named. */
export function NowPill({ text, people }: { text: string; people: Person[] }) {
  const kind = NOW.find((k) => k.when.test(text));
  const Icon = kind?.icon ?? Hourglass;
  return (
    <span className="-ml-2 inline-flex min-h-6 max-w-[calc(100%+8px)] items-center gap-1.5 rounded-[12px] bg-field py-0.5 pr-2.5 pl-2 text-xs font-medium text-pretty text-[var(--tx)]">
      <Icon aria-hidden="true" size={12} strokeWidth={2} className={`flex-none ${kind?.green ? "text-[var(--green)]" : "text-[var(--tx2)]"}`} />
      <span className="min-w-0">{named(text, people, true)}</span>
    </span>
  );
}
