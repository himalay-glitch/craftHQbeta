import { useEffect, useId, useState, type SubmitEvent } from "react";
import { ChevronRight, Quote, Signpost, Stamp } from "lucide-react";
import type { Decision } from "@/types/stories";
import { Collapse } from "./Collapse";
import { PanelSection } from "./PanelSection";
import { TAP } from "./controls";

import { Tip } from "./Tip";
// Decisions, under the status on the right (Shubham, 26 Nov): what was settled on this story, by whom and when, kept
// for good, so a misunderstanding or a debate can always be settled by looking it up. Newest first, one line each;
// a row opens to say where it came from, with "See in chat" and, for answers and saved decisions, "Change". A change
// never edits the old decision: it adds a new one, and the old one stays, crossed out.

const SHOWN = 4;

/** Each decision wears a stamp for how it was made (Shubham, 30 Nov: every card its own look): an approval (a move on
 *  the story) is stamped, an answer chose a way, a saved one is quoted from a message. Dark, like a seal; a decision
 *  that was replaced fades with it. */
const KIND: Record<Decision["kind"], { say: string }> = {
  approval: { say: "Approval" },
  answer: { say: "Answer" },
  saved: { say: "Saved from a message" },
};

function KindIcon({ kind }: { kind: Decision["kind"] }) {
  const props = { size: 13, strokeWidth: 2 } as const;
  return kind === "approval" ? <Stamp {...props} /> : kind === "answer" ? <Signpost {...props} /> : <Quote {...props} />;
}

const LINK = `${TAP} inline-flex min-h-6 items-center rounded-sm text-xs font-medium text-foreground underline decoration-border-control underline-offset-2 transition-colors duration-(--duration-instant) hover:decoration-current`;

interface StoryDecisionsProps {
  /** Newest first. */
  decisions: Decision[];
  /** Questions still waiting on an answer, oldest first. */
  open: { id: string; question: string }[];
  /** Scrolls the chat to an entry and tints it for a moment. */
  onSee: (entryId: string) => void;
  /** Whether that entry is in the chat on this visit (decisions saved on an earlier visit may point at a note that isn't). */
  inChat: (entryId: string) => boolean;
  onChange: (d: Decision, text: string) => void;
  /** From 1024 px: a white box of its own that folds (Shubham, 27 Nov: "Decisions is also a separate part"). */
  boxed?: boolean;
}

/** How long a decision just made keeps the box open, so you see it land, before the box folds (a moment later). */
const FRESH_MS = 3000;

export function StoryDecisions({ decisions, open, onSee, inChat, onChange, boxed }: StoryDecisionsProps) {
  const [all, setAll] = useState(false);
  // A decision made while you're here (an answer, an approval, a message saved, a change): the newest one changes.
  const newest = decisions.find((d) => !d.replacedBy)?.id;
  const [seen, setSeen] = useState(newest);
  const [fresh, setFresh] = useState<string | undefined>(undefined);
  if (newest !== seen) {
    setSeen(newest);
    setFresh(newest);
  }
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(undefined), FRESH_MS);
    return () => window.clearTimeout(t);
  }, [fresh]);
  // What's going on in Decisions (Shubham, 2 Dec: "we don't have the Decisions window open for 1st or 2 decisions"): a
  // question waiting on an answer, then the decision it became, for a moment. The box is open for both, and folds after.
  const going = open.length > 0 ? "Waiting on you" : fresh ? "Just decided" : undefined;
  const current = decisions.filter((d) => !d.replacedBy).length;
  const shown = all ? decisions : decisions.filter((d) => !d.replacedBy).slice(0, SHOWN);
  const hidden = decisions.length - shown.length;

  return (
    <PanelSection
      id="decisions"
      title="Decisions"
      count={current > 0 ? current : undefined}
      boxed={boxed}
      going={going}
      extra={
        // A question still waiting: one tap to it, wherever it is.
        open.length > 0 && (
          <button
            type="button"
            onClick={() => onSee(open[0].id)}
            className={`${TAP} inline-flex h-6 items-center gap-1.5 rounded-full bg-warning-tint px-2 text-xs font-medium text-warning-ink transition-[filter] duration-(--duration-instant) hover:brightness-95`}
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-warning" />
            {open.length} open
          </button>
        )
      }
    >
      {decisions.length === 0 ? (
        <div className="mt-1.5 flex items-start gap-2.5">
          <span aria-hidden="true" className="flex size-7 flex-none items-center justify-center rounded-full border border-dashed border-border-control text-muted-foreground">
            <Stamp size={13} strokeWidth={2} />
          </span>
          <p className="m-0 text-xs text-pretty text-muted-foreground">
            Nothing decided yet. Answers to questions, approvals and messages you save as decisions are kept here for good.
          </p>
        </div>
      ) : (
        <ul className="-mx-2 mt-1 flex list-none flex-col p-0">
          {shown.map((d) => (
            <DecisionRow key={d.id} d={d} onSee={onSee} inChat={inChat} onChange={onChange} />
          ))}
        </ul>
      )}
      {(hidden > 0 || all) && decisions.length > SHOWN && (
        <button type="button" onClick={() => setAll((a) => !a)} className={`${LINK} mt-1 self-start text-muted-foreground`}>
          {all ? "Show fewer" : `Show all ${decisions.length}`}
        </button>
      )}
    </PanelSection>
  );
}

function DecisionRow({ d, onSee, inChat, onChange }: { d: Decision; onSee: (id: string) => void; inChat: (id: string) => boolean; onChange: (d: Decision, text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(d.text);
  const inputId = useId();
  const replaced = Boolean(d.replacedBy);
  // Approvals are changed by moving the story, not by rewording them.
  const changeable = !replaced && d.kind !== "approval";
  const where =
    d.kind === "answer"
      ? d.question && `Answered: ${d.question}`
      : d.kind === "approval"
        ? "A move on the story’s status"
        : d.replaces
          ? "Replaces an earlier decision"
          : d.from && `Saved from ${d.from === "You" ? "your" : `${d.from}’s`} message`;

  const save = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || text === d.text) return;
    onChange(d, text);
    setEditing(false);
    setOpen(false);
  };

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="group flex w-full items-start gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors duration-(--duration-instant) hover:bg-hover"
      >
        <Tip label={KIND[d.kind].say}>
          <span
            aria-hidden="true"
            className={`mt-0.5 flex size-7 flex-none items-center justify-center rounded-full ${replaced ? "bg-field text-muted-foreground" : "bg-inverse text-white"}`}
          >
            <KindIcon kind={d.kind} />
          </span>
        </Tip>
        <span className="min-w-0 flex-1">
          <span className="sr-only">{KIND[d.kind].say}: </span>
          <span className={`block text-sm font-medium text-pretty ${replaced ? "text-muted-foreground line-through decoration-muted-foreground/60" : "text-foreground"}`}>
            {d.text}
          </span>
          <span className="block text-xs text-muted-foreground">
            {d.replacedBy ? `Replaced by ${d.replacedBy.by} · ${d.replacedBy.at}` : `${d.by} · ${d.at}`}
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          size={14}
          strokeWidth={1.75}
          className={`mt-1 flex-none text-muted-foreground opacity-0 transition-[transform,opacity] duration-(--duration-instant) group-hover:opacity-100 group-focus-visible:opacity-100 ${open ? "rotate-90 opacity-100" : ""}`}
        />
      </button>
      <Collapse open={open}>
        <div className="pt-0.5 pr-2 pb-2 pl-11.5">
          {where && <p className="m-0 text-xs text-pretty text-muted-foreground">{where}</p>}
          {d.others && d.others.length > 0 && (
            <p className="m-0 mt-1 text-xs text-pretty text-muted-foreground">
              Not chosen: {d.others.join(" · ")}
            </p>
          )}
          {editing ? (
            <form onSubmit={save} className="mt-2 flex flex-col gap-2">
              <label htmlFor={inputId} className="text-xs font-medium text-foreground">
                The new decision
              </label>
              <textarea
                id={inputId}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={2}
                autoFocus
                className="field-sizing-content max-h-32 min-h-14 w-full resize-none rounded-xl border border-border-control bg-card px-2.5 py-1.5 text-sm text-foreground pointer-coarse:text-base outline-none focus:border-primary"
              />
              <p className="m-0 text-xs text-muted-foreground">The old one stays, crossed out, so you can see what changed.</p>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!draft.trim() || draft.trim() === d.text}
                  className="inline-flex h-7 items-center rounded-full bg-primary px-3 text-sm font-medium text-white transition-colors duration-(--duration-instant) hover:bg-primary-hover disabled:bg-pressed"
                >
                  Save change
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setDraft(d.text);
                  }}
                  className="inline-flex h-7 items-center rounded-full border border-border-control bg-card px-3 text-sm font-medium text-foreground hover:bg-hover"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            (d.entryId && inChat(d.entryId)) || changeable ? (
              <div className="mt-1 flex flex-wrap gap-x-3">
                {d.entryId && inChat(d.entryId) && (
                  <button type="button" onClick={() => d.entryId && onSee(d.entryId)} className={LINK}>
                    See in chat
                  </button>
                )}
                {changeable && (
                  <button type="button" onClick={() => setEditing(true)} className={LINK}>
                    Change
                  </button>
                )}
              </div>
            ) : null
          )}
        </div>
      </Collapse>
    </li>
  );
}
