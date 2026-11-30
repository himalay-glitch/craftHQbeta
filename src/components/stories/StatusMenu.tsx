import { useState } from "react";
import { DropdownMenu } from "radix-ui";
import {
  Circle,
  CircleCheck,
  CircleDashed,
  Clock,
  CircleExclamationPoint,
  CircleSlash,
  CircleX,
  Ellipsis,
  Eye,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GitPullRequestCreate,
  LoaderCircle,
  PencilLine,
  Play,
  RotateCcw,
  RotateCw,
  type LucideIcon,
} from "lucide-react";
import type { NeedKind, StoryStatus } from "@/types/dashboard";
import { ICON_BTN } from "@/components/dashboard/classes";
import { Tip } from "@/components/dashboard/Tip";
import chat from "./chat.module.css";
import { useNow } from "./clock";
import { isStalled, type RobotRun } from "./estimate";
import { columnLabel, STATUS_LABEL, type MoveOption, type StatusMove } from "./stage";
import { nowOf, OWNER, type Owner, type Turn } from "./StatusPicker";

/** The tone's own ink for the words, where DESIGN.md §7.12 has one; otherwise ink on the tint, as the Status box's words. */
const WORDS: Partial<Record<Owner, string>> = { you: "text-warning-ink", success: "text-success-ink", danger: "text-danger-ink" };

/** One icon per state (DESIGN.md §3.6): each has its own shape, so it reads without the colour. */
function StatusIcon({ owner, status, queued, className }: { owner: Owner; status: StoryStatus; queued: boolean; className: string }) {
  const props = { "aria-hidden": true, size: 12, strokeWidth: 2, className: `flex-none ${className}` } as const;
  if (owner === "danger") return <CircleX {...props} />;
  if (owner === "you") return <CircleExclamationPoint {...props} />;
  if (owner === "success") return <GitMerge {...props} />;
  if (owner === "asker" || owner === "builder" || owner === "checker") return queued ? <Clock {...props} /> : <LoaderCircle {...props} />;
  if (status === "pull_request") return <GitPullRequest {...props} />;
  if (status === "cancelled") return <CircleSlash {...props} />;
  if (status === "done") return <CircleCheck {...props} />;
  if (status === "new" || status === "planning") return <CircleDashed {...props} />;
  return <Circle {...props} />;
}

/**
 * The status, once, beside the story's title (Shubham, 25 Nov: simpler). DESIGN.md §7.12's pill: an icon (12 px) and
 * the label in caption medium, on a tint, 20 px tall. It says what the Status box on the right says, in its colours
 * (Shubham, 30 Nov: "same as the status on the right side, colours and all"): the stage's name, as the box's big word,
 * on the tint of whoever has the story, worked out by the box's own rule (`nowOf`), so the two can't drift apart. The
 * status's own word, when it differs ("Queued", "In progress"), and what's under way are its tooltip and part of its
 * spoken name. Read-only: it changes from the ⋯ menu or the Status box.
 */
export function StatusBadge({ status, detail, dot, turn, need, robotRun }: { status: StoryStatus; detail?: string; dot: string; turn: Turn; need?: NeedKind; robotRun?: RobotRun }) {
  const name = columnLabel(status);
  // A run that went quiet turns amber, as the box does: the same rule (estimate.ts), the same clock.
  const clock = useNow(Boolean(robotRun?.phase));
  const stalled = isStalled(status, turn.kind === "stuck", robotRun, clock);
  const owner: Owner = stalled ? "you" : nowOf(status, need, turn, robotRun, dot.includes("16a34a"), undefined).owner;
  const look = OWNER[owner];
  const own = STATUS_LABEL[status];
  const said = [own !== name ? own : null, detail && detail !== own && detail !== name ? detail : null].filter(Boolean).join(" · ");
  const pill = (
    <span
      key={name}
      className={`inline-flex h-5 flex-none items-center gap-1 rounded-full px-2 text-xs font-medium ${look.tile} ${WORDS[owner] ?? "text-[var(--tx)]"} ${FADE} ${chat.labelIn}`}
    >
      <StatusIcon owner={owner} status={status} queued={Boolean(robotRun?.queued)} className={`${look.ink} ${FADE}`} />
      <span className="sr-only">Status: </span>
      {name}
      {said && <span className="sr-only">, {said}</span>}
    </span>
  );
  return said ? <Tip label={said}>{pill}</Tip> : pill;
}

/** A change of who has it fades, over the box's 600 ms (DESIGN.md §3.7), so the pill and the box turn together. */
const FADE = "transition-colors duration-[600ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none";

const ICON: Record<MoveOption["icon"], LucideIcon> = {
  plan: PencilLine,
  build: Play,
  rebuild: RotateCw,
  reopen: RotateCcw,
  pr: GitPullRequestCreate,
  close: GitPullRequestClosed,
  done: CircleCheck,
  cancel: CircleSlash,
};

// DESIGN.md §7.6: a card with a hairline ring (no shadow, Shubham 26 Nov), 4 px inside; one-line 32 px items with a muted
// 16 px icon; groups split by a hairline with 4 px of space; the destructive item last, in danger ink. It's portalled
// out of the page, so it uses DESIGN.md's global tokens (foreground, muted), not the page's scoped ones.
const CONTENT = `${chat.menu} z-50 max-h-[60vh] min-w-[180px] max-w-[320px] overflow-y-auto rounded-xl bg-card p-1 ring-1 ring-black/[0.08] outline-none`;
const ITEM =
  "flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm whitespace-nowrap outline-none select-none " +
  "data-highlighted:bg-hover data-disabled:cursor-default data-disabled:opacity-40";
const SEPARATOR = "-mx-1 my-1 h-px bg-border";
const NOTE = "max-w-[280px] px-2 pt-1.5 pb-1 text-xs";

/** A plain action at the top of ⋯: going to the previous or next story, copying the link. */
export interface MenuLink {
  label: string;
  icon: LucideIcon;
  /** Muted, on the right: the story it goes to ("hq-42"). */
  hint?: string;
  disabled?: boolean;
  onSelect: () => void;
}

interface StatusMenuProps {
  /** Previous story, Next story and Copy link, which used to be buttons in the top row (Shubham, 25 Nov: simpler). */
  links?: MenuLink[];
  moves: MoveOption[];
  /** While a robot holds a build: one quiet line says why, and the moves stay in view but can't be chosen.
   *  Cancel story still can (it asks first), so a build can always be stopped. */
  locked?: string;
  /** Returns why a move was refused (a teammate changed the story first), or nothing when it was applied. */
  onMove: (move: StatusMove) => string | void;
  /** Catches the page up with the teammate's change, from a refusal. */
  onCatchUp?: () => void;
  /** "hq-21", for the button's accessible name. */
  storyLabel: string;
}

/** The ⋯ button's id: focus comes back to it when a confirm opened from the menu closes. */
export const MORE_BUTTON_ID = "story-more-button";

/**
 * The story's ⋯ (More) menu in the page's top row (DESIGN.md §4.5, §7.6): the status moves that make sense from
 * here, each a verb and its object. Choosing one does it at once with Undo in a toast, or asks first when it
 * would throw away a running build (§6.11).
 */
export function StatusMenu({ links = [], moves, locked, onMove, onCatchUp, storyLabel }: StatusMenuProps) {
  // A move that was refused stays in the open menu with its reason, instead of the moves (they'd act on old state).
  const [refusal, setRefusal] = useState<string | null>(null);
  const choose = (move: StatusMove) => (e: Event) => {
    const why = onMove(move);
    if (why) {
      e.preventDefault();
      setRefusal(why);
    }
  };
  const kept = moves.filter((m) => m.move !== "cancelled");
  const cancel = moves.find((m) => m.move === "cancelled");

  return (
    <DropdownMenu.Root modal={false} onOpenChange={(open) => !open && setRefusal(null)}>
      <Tip label="More">
        <DropdownMenu.Trigger id={MORE_BUTTON_ID} aria-label={`More actions for ${storyLabel}`} className={`${ICON_BTN} data-[state=open]:bg-black/5 data-[state=open]:text-foreground`}>
          <Ellipsis aria-hidden="true" size={16} strokeWidth={1.75} />
        </DropdownMenu.Trigger>
      </Tip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} collisionPadding={8} className={CONTENT}>
          {refusal ? (
            <>
              <p role="alert" className={`${NOTE} text-danger-ink`}>
                {refusal}
              </p>
              {onCatchUp && (
                <DropdownMenu.Item onSelect={onCatchUp} className={`${ITEM} text-foreground`}>
                  <Eye aria-hidden="true" size={16} strokeWidth={1.75} className="flex-none text-muted-foreground" />
                  See the change
                </DropdownMenu.Item>
              )}
            </>
          ) : (
            <>
              {links.map(({ label, icon: Icon, hint, disabled, onSelect }) => (
                <DropdownMenu.Item key={label} disabled={disabled} onSelect={onSelect} className={`${ITEM} text-foreground`}>
                  <Icon aria-hidden="true" size={16} strokeWidth={1.75} className="flex-none text-muted-foreground" />
                  {label}
                  {hint && <span className="ml-auto pl-4 text-xs text-muted-foreground tabular-nums">{hint}</span>}
                </DropdownMenu.Item>
              ))}
              {links.length > 0 && (moves.length > 0 || locked) && <DropdownMenu.Separator className={SEPARATOR} />}
              {locked && <DropdownMenu.Label className={`${NOTE} text-muted-foreground`}>{locked}</DropdownMenu.Label>}
              {kept.map((m) => (
                <MoveItem key={m.move} option={m} disabled={Boolean(locked)} onSelect={choose(m.move)} />
              ))}
              {cancel && (
                <>
                  {kept.length > 0 && <DropdownMenu.Separator className={SEPARATOR} />}
                  <MoveItem option={cancel} onSelect={choose("cancelled")} danger />
                </>
              )}
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function MoveItem({ option, onSelect, danger, disabled }: { option: MoveOption; onSelect: (e: Event) => void; danger?: boolean; disabled?: boolean }) {
  const Icon = ICON[option.icon];
  return (
    <DropdownMenu.Item disabled={disabled} onSelect={onSelect} className={`${ITEM} ${danger ? "text-danger-ink" : "text-foreground"}`}>
      <Icon aria-hidden="true" size={16} strokeWidth={1.75} className={`flex-none ${danger ? "" : "text-muted-foreground"}`} />
      {option.label}
    </DropdownMenu.Item>
  );
}
