import { Fragment, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Clock,
  GitPullRequest,
  MessageCircleQuestionMark,
  OctagonAlert,
  Signpost,
  Sparkle,
  type LucideIcon,
} from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import type { Story } from "@/types/dashboard";
import { REASON_LABEL, type Decision, type QuickMove, type Reason } from "./decisions";
import { BTN_PRIMARY, BTN_SECONDARY } from "./classes";
import { chatHref, daysUntil, isoDate, NEED_STATUS, shortDate, storyRef } from "./format";
import { Tip } from "./Tip";

interface DecisionCardProps {
  story: Story;
  decision: Decision;
  /** What happened, said on the card as it leaves. */
  sent: string | null;
  /** Takes the card's one move. */
  onMove: (move: QuickMove) => void;
  /** Opens the story (the plan, the preview, where it stopped). */
  onOpen: () => void;
}

// Each reason has its own mark, so the deck reads as different asks at a glance, beside the status pill's tone.
const REASON_ICON: Record<Reason, LucideIcon> = {
  question: MessageCircleQuestionMark,
  plan: ClipboardCheck,
  review: GitPullRequest,
  stopped: OctagonAlert,
  new: Sparkle,
  next: Signpost,
};

// A question longer than this runs past two lines at 20 px in the card's 390 px, so it steps down to 17 px instead.
const LONG_QUESTION = 80;
const BTN_H = "h-10 px-4";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Today in the browser's calendar. The server has no "today" of its own (the page is built ahead), so its render, and
// the first one in the browser, say the plain date; the browser then says "today", "tomorrow" or "went ahead".
const noSubscribe = () => () => {};
const useToday = () =>
  useSyncExternalStore(
    noSubscribe,
    () => isoDate(new Date()),
    () => null,
  );

/** When the default goes ahead, said for the day it is. */
function useWhen(by: string) {
  const today = useToday();
  const days = today === null ? null : daysUntil(by, today);
  if (days !== null && days < 0) return { passed: true, text: shortDate(by, false) };
  return { passed: false, text: days === 0 ? "today" : days === 1 ? "tomorrow" : shortDate(by) };
}

/** Inside the recommendation: it's also the default, so say when it goes ahead on its own. */
function GoesAhead({ by, note }: { by: string; note?: string }) {
  const when = useWhen(by);
  return (
    <p className="mt-3 flex gap-1.5 border-t border-[#1F57C3]/10 pt-3 text-[13px] leading-[18px] text-[var(--tx2)]">
      <Clock aria-hidden="true" size={14} strokeWidth={1.75} className="mt-0.5 flex-none" />
      <span className="text-pretty">
        {when.passed ? `Went ahead ${when.text}.` : `Goes ahead ${when.text} if nobody answers.`}
        {note && ` ${capital(note)}.`}
      </span>
    </p>
  );
}

/** Under the card's body: the default, when it isn't the recommendation (or there is none). */
function NoAnswer({ label, by, note }: { label: string; by: string; note?: string }) {
  const when = useWhen(by);
  return (
    <p className="mt-3 flex gap-1.5 pl-1 text-[13px] leading-[18px] text-[var(--tx2)]">
      <Clock aria-hidden="true" size={14} strokeWidth={1.75} className="mt-0.5 flex-none" />
      <span className="text-pretty">
        {when.passed ? `Went ahead ${when.text}: ` : `No answer ${when.text === "today" ? "today" : `by ${when.text}`}: `}
        <span className="font-medium text-[var(--tx)]">{label}</span>
        {note && `, and ${note}`}
      </span>
    </p>
  );
}

/**
 * One story in Needs you, as a state card (DESIGN.md §5.6: what needs me, in five seconds). It answers four
 * questions, top to bottom:
 *
 * 1. Why is it here? Its status pill (the story's real status, §7.12) and the reason it's in the queue, each reason
 *    with its own mark: a question, a plan to approve, a review, a stopped run, a new story, no next step.
 * 2. What does it need? The headline: the agent's question, or what the step asks. Then the story, its facts, its tags.
 * 3. What if nobody acts? The default and when it goes ahead.
 * 4. What's the fastest safe move? The recommendation, with its reason beside it (§2.2), and one button to take it.
 *    Anything else (another answer, your own words, reading the plan) is the other button, into the story or its chat,
 *    where the whole conversation lives. With no recommendation, that's the only button.
 */
export function DecisionCard({ story, decision, sent, onMove, onOpen }: DecisionCardProps) {
  const qId = `deck-q-${story.id}`;
  const long = decision.question.length > LONG_QUESTION;
  const ReasonIcon = REASON_ICON[decision.reason];
  const { move, fallback } = decision;
  const toChat = decision.open.to === "chat";
  const openClass = `${move ? BTN_SECONDARY : BTN_PRIMARY} ${BTN_H}`;
  // The agent recommends an answer to its question; for the other kinds the move is simply the step's next one.
  const moveLabel = decision.reason === "question" ? "Recommended" : "Next step";

  return (
    <article aria-labelledby={qId} className="relative flex min-h-0 flex-1 flex-col">
      {/* 1. Why it's here: the status, the reason, when it was asked. */}
      <div className="flex min-w-0 items-center gap-2 text-[13px] leading-[18px] text-[var(--tx2)]">
        {story.need && <StatusPill status={NEED_STATUS[story.need]} className="flex-none" />}
        <span className="inline-flex flex-none items-center gap-1 font-medium text-[var(--tx)]">
          <ReasonIcon aria-hidden="true" size={14} strokeWidth={1.75} className="text-[var(--tx2)]" />
          {REASON_LABEL[decision.reason]}
        </span>
        {story.updated && <span className="min-w-0 truncate">· {story.updated}</span>}
        {/* The way to the story's chat on the Stories page. Not a drag handle, so the card's swipe never starts on it. */}
        <Tip label="Open in the story’s chat">
          <a
            href={chatHref(story.id)}
            draggable={false}
            aria-label={`Open ${storyRef(story.id)} in its chat`}
            className="-my-1.5 -mr-1.5 ml-auto inline-flex size-8 flex-none items-center justify-center rounded-full border border-[var(--card-line)] bg-white text-[var(--tx2)] transition-colors duration-[120ms] hover:border-[var(--ctl-h)] hover:bg-[var(--ctl-bg-h)] hover:text-[var(--tx)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cta)]/40"
          >
            <ArrowUpRight aria-hidden="true" size={16} strokeWidth={1.75} />
          </a>
        </Tip>
      </div>

      {/* The middle. It fits in budget; if a long one doesn't, on a desktop (where the card's height is the tray's) it
          scrolls and the buttons stay at the foot. On a phone the card is as tall as it says and the page scrolls, so
          it's no scroll area there: one would catch a vertical swipe on the card and the page wouldn't move. */}
      <div className="-mx-1 mt-3 min-h-0 flex-1 px-1 lg:overflow-y-auto lg:overscroll-contain">
        {/* 2. What it needs. */}
        <h3
          id={qId}
          className={`font-semibold text-pretty text-[var(--tx)] ${
            long ? "text-[17px] leading-6 tracking-[-0.008em]" : "text-[20px] leading-7 tracking-[-0.012em]"
          }`}
        >
          {decision.question}
        </h3>
        <p className="mt-2 text-[14px] leading-5 text-[var(--tx2)]">
          <button
            type="button"
            onClick={onOpen}
            className="font-medium text-[var(--tx)] underline decoration-black/20 underline-offset-[3px] transition-colors duration-[120ms] hover:decoration-current"
          >
            {story.title}
          </button>{" "}
          <span className="whitespace-nowrap tabular-nums">{storyRef(story.id)}</span>
          {decision.evidence.map((e) => (
            <Fragment key={e.text}>
              {" · "}
              <span className={e.tone === "negative" ? "text-[#B3261E]" : undefined}>{e.text}</span>
            </Fragment>
          ))}
        </p>
        {/* The agent's tags: how soon, how far it reaches, who it's for. */}
        {!!decision.tags?.length && (
          <ul className="mt-2.5 flex list-none flex-wrap gap-1.5" aria-label="Tags">
            {decision.tags.map((t) => (
              <li key={t} className="inline-flex h-5 items-center rounded-md bg-[#F1F1F2] px-1.5 text-[12px] leading-4 font-medium text-[var(--tx)]">
                {t}
              </li>
            ))}
          </ul>
        )}

        {/* 4. The fastest safe move, with its reason (and, when it's also the default, 3. when it goes ahead). */}
        {move ? (
          <section aria-label={moveLabel} className="mt-4 rounded-[16px] border border-[#1F57C3]/15 bg-[#F5F8FF] p-4">
            <p className="flex items-baseline justify-between gap-3 text-[12px] leading-4 font-medium">
              <span className="text-[#1F57C3]">{moveLabel}</span>
              {!!decision.answerCount && decision.answerCount > 1 && (
                <span className="font-normal text-[var(--tx2)]">1 of {decision.answerCount} answers</span>
              )}
            </p>
            <p className="mt-1.5 text-[15px] leading-[22px] font-semibold text-pretty text-[var(--tx)]">{move.answer}</p>
            <p className="mt-1 line-clamp-3 text-[13px] leading-[18px] text-pretty text-[var(--tx2)]">{move.why}</p>
            {fallback?.isMove && <GoesAhead by={fallback.by} note={fallback.note} />}
          </section>
        ) : (
          decision.answers && (
            // No recommendation: the answers by name, so the card still says what's being asked.
            <section aria-label="Answers" className="mt-4 rounded-[16px] border border-[var(--card-line)] p-4">
              <p className="text-[12px] leading-4 font-medium text-[var(--tx2)]">
                {decision.answers.length} {decision.answers.length === 1 ? "answer" : "answers"}, none recommended
              </p>
              <ul className="mt-2 flex list-none flex-col gap-1">
                {decision.answers.slice(0, 4).map((a) => (
                  <li key={a} className="flex gap-2 text-[14px] leading-5 text-[var(--tx)]">
                    <span aria-hidden="true" className="mt-2 size-1 flex-none rounded-full bg-[var(--tx2)]" />
                    <span className="min-w-0 truncate">{a}</span>
                  </li>
                ))}
              </ul>
            </section>
          )
        )}

        {/* 3. What goes ahead if nobody acts, when that isn't the recommendation. */}
        {fallback && !fallback.isMove && <NoAnswer label={fallback.label} by={fallback.by} note={fallback.note} />}
      </div>

      {/* The buttons, at the card's foot on every card: anything else, into the story or its chat; then the move.
          Enter takes the move or, with none, goes to the story. */}
      <form
        data-deck-form
        onSubmit={(e) => {
          e.preventDefault();
          if (move) onMove(move);
          else if (toChat) window.location.assign(chatHref(story.id));
          else onOpen();
        }}
        // On a phone the two stack, full width, the move at the bottom under the thumb.
        className="flex flex-none flex-col items-stretch gap-2 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end [@media(max-height:820px)]:pt-3"
      >
        {toChat ? (
          <a href={chatHref(story.id)} draggable={false} className={openClass}>
            {decision.open.label}
            <ArrowUpRight aria-hidden="true" size={16} strokeWidth={1.75} />
          </a>
        ) : (
          <button type="button" onClick={onOpen} className={openClass}>
            {decision.open.label}
          </button>
        )}
        {move && (
          <button type="submit" className={`${BTN_PRIMARY} ${BTN_H}`}>
            {move.button}
            <kbd aria-hidden="true" className="hidden font-sans text-white/70 [@media(pointer:fine)]:inline">
              ↵
            </kbd>
          </button>
        )}
      </form>

      {/* What happened, as the card leaves. */}
      {sent !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="absolute -inset-5 z-10 flex flex-col sm:-inset-6 [@media(min-width:640px)_and_(max-height:820px)]:-inset-5 items-center justify-center rounded-[24px] bg-white px-6 text-center"
        >
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[#16A34A] text-white">
            <Check aria-hidden="true" size={22} strokeWidth={2.5} />
          </span>
          <p className="mt-3 text-[17px] leading-6 font-semibold text-[var(--tx)]">{sent}</p>
          <p className="mt-0.5 max-w-[80%] truncate text-[13px] leading-[18px] text-[var(--tx2)]">
            {storyRef(story.id)} · {story.title}
          </p>
        </motion.div>
      )}
    </article>
  );
}
