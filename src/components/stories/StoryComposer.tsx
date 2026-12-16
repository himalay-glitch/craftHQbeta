import { useRef, useState, type ClipboardEvent, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import { ArrowUp, AtSign, Maximize2, Mic, Minimize2, Plus, RefreshCw, Square, X } from "lucide-react";
import type { Person } from "@/types/dashboard";
import type { FileRef, Segment } from "@/types/stories";
import { ICON_BTN, ICON_BTN_FIXED, TAP } from "./controls";
import { storyRef } from "@/components/dashboard/format";
import { AttachedFiles, type Attachment } from "./AttachedFiles";
import { names, parseText } from "./RichText";
import { SuggestionList, useSuggestions, type Suggestion } from "./Suggestions";
import chat from "./chat.module.css";
import { nextAsk, type NextAskInput } from "./nextAsk";
import { DICTATION_ERROR, useDictation } from "./dictation";

import { Tip } from "./Tip";
export const COMPOSER_INPUT_ID = "story-composer-input";
/** The box's file picker, so a step outside it ("Add screens" in the welcome) can open it. */
export const COMPOSER_FILES_ID = "story-composer-files";

interface StoryComposerProps {
  storyId: number;
  people: Person[];
  stories: { id: number; title: string }[];
  /** A message can rebuild the story (it's in review or at its pull request), once "Ask for changes" turns `rebuild` on. */
  canRebuild: boolean;
  rebuild: boolean;
  onRebuildChange: (rebuild: boolean) => void;
  /** Quick replies shown above the box; choosing one fills it in. */
  suggestions?: string[];
  /** What the suggested next message is chosen from (nextAsk.ts); null while the robot reads or works. The suggestion
   *  shows faintly in the empty box, Tab writes it in, Esc puts it away, and it takes the quick replies' place. */
  suggestFrom?: NextAskInput | null;
  /** The line above the box: what a note does in the story's status (statuses guide: a note is a conversation,
   *  a status is an instruction). */
  hint?: string;
  /** The empty box's words, when something outside it asked for particular ones ("Add details" in the welcome). */
  placeholder?: string;
  /** The writer: tagging yourself needs no warning. */
  viewerName?: string;
  onSend: (message: { text: Segment[]; files: FileRef[]; rebuild: boolean }) => void;
}

const draftKey = (id: number) => `crafthq:story-draft:${id}`;
function readDraft(id: number) {
  try {
    return window.localStorage.getItem(draftKey(id)) ?? "";
  } catch {
    return "";
  }
}
function writeDraft(id: number, text: string) {
  try {
    if (text) window.localStorage.setItem(draftKey(id), text);
    else window.localStorage.removeItem(draftKey(id));
  } catch {
    // Storage blocked: the draft lives until the page closes.
  }
}

const kindOf = (f: File): FileRef["kind"] => (f.type.startsWith("image/") ? "image" : f.type.startsWith("video/") ? "video" : "file");

/** A paste longer than this becomes a card above the field instead of filling the box (as Claude does with long
 *  pastes): an error log or a spec stays readable, and the message around it stays short. */
const LONG_PASTE = { lines: 12, chars: 1200 };
const lineCount = (t: string) => t.split(/\r\n|\r|\n/).length;

/** The field's usual most, 160 px; past it the expand button shows, and expanded it grows to most of the window. */
const FIELD_MAX = 160;

/** A key, as DESIGN.md §7.18 draws it: muted on the field fill, at least 18 px square. */
const KBD = "inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-sm bg-field px-1 font-sans text-xs font-medium text-muted-foreground";

// A small, one-row box (Shubham, 30 Nov: "a small field instead of this big, like Grok"): "+" to attach on the left,
// the words in the middle, the microphone and send on the right, all on one 48 px pill. It grows only as the words do,
// the buttons staying at the foot. No Rebuild toggle (Shubham, 30 Nov: "we can remove that"): a note is a note.
// Choosing "Ask for changes" on the review card is what makes a message rebuild the story, and the box then says so
// on a small blue line you can cancel.

/**
 * The message box of the story's chat, which is the robots': Attach (or paste, or drop anything on it), dictate, and
 * a send button that wakes up as you type. Everything sent here goes to the agent; people talk in Messages (Shubham,
 * 26 Nov: no Team on the story page). So "@" lists nobody, and a teammate tagged here anyway gets a line saying they
 * won't see it. "#" links another story. The draft is kept per story. A long paste becomes a card above the words
 * ("Edit as text" puts it back), and a long message can make the box bigger.
 */
export function StoryComposer({ storyId, people, stories, canRebuild, rebuild, onRebuildChange, suggestions = [], suggestFrom, hint, placeholder, viewerName, onSend }: StoryComposerProps) {
  // The story page renders only in the browser (client:only), so local storage can be read straight away.
  const [text, setText] = useState(() => readDraft(storyId));
  const [files, setFiles] = useState<Attachment[]>([]);
  const [caret, setCaret] = useState(0);
  const [dragging, setDragging] = useState(false);
  // The field holds more than its usual height (the expand button shows), and whether it's expanded.
  const [tall, setTall] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // The suggestion put away with Esc, for this turn of the conversation: once the robot replies again, even the same
  // sentence can come back.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const nextFileId = useRef(0);

  const update = (value: string, at: number) => {
    setText(value);
    setCaret(at);
    writeDraft(storyId, value);
  };

  const list = useSuggestions({
    text,
    caret,
    inputRef,
    apply: update,
    find: (sigil, q): Suggestion[] =>
      sigil === "@"
        ? []
        : stories
            .filter((s) => s.id !== storyId && (storyRef(s.id).includes(q) || String(s.id).startsWith(q.replace(/^hq-/, "")) || s.title.toLowerCase().includes(q)))
            .map((s) => ({ key: String(s.id), insert: `#${storyRef(s.id)}`, label: s.title, meta: storyRef(s.id), icon: null })),
  });

  // Dictation (dictation.ts): what you say goes into the box where the caret was, as you say it, and stays there for
  // you to read and send. `spoken` holds the text around that spot while you speak.
  const spoken = useRef<{ before: string; after: string } | null>(null);
  // The meter's ref callback apart from the rest, so the rest can be read while the box draws.
  const { meter, ...dictation } = useDictation({
    onText: (settled, pending) => {
      const around = spoken.current;
      if (!around) return;
      const said = `${settled}${pending}`.replace(/^\s+/, "");
      const at = around.before.length + said.length;
      list.placeCaret(at);
      update(`${around.before}${said}${around.after}`, at);
      requestAnimationFrame(() => {
        const el = inputRef.current;
        if (el) setTall(el.scrollHeight > FIELD_MAX);
      });
    },
  });
  const dictate = () => {
    const at = Math.min(caret, text.length);
    const before = text.slice(0, at);
    spoken.current = { before: before && !/\s$/.test(before) ? `${before} ` : before, after: text.slice(at) };
    void dictation.start();
    inputRef.current?.focus();
  };

  const canSend = Boolean(text.trim() || files.length);
  // The suggested next message shows only in an empty box, as Claude's does: typing hides it, emptying the box brings
  // it back.
  const suggestion = suggestFrom ? nextAsk(suggestFrom) : null;
  const turn = `${suggestFrom?.entries.length ?? 0}:${suggestion}`;
  const ghost = suggestion && turn !== dismissed && !text && files.length === 0 && !dictation.listening ? suggestion : null;
  /** Tab (or the hint, or "Use suggestion" on touch): the suggestion is written into the box, ready to send or edit. */
  const takeGhost = () => {
    if (!ghost) return;
    list.placeCaret(ghost.length);
    update(ghost, ghost.length);
    inputRef.current?.focus();
  };
  // A teammate tagged here (typed out, not picked from the list) won't be told: say so before it's sent.
  const tagged = [
    ...new Set(
      (text.trim() ? parseText(text, people, stories) : []).flatMap((seg) => (typeof seg !== "string" && seg.type === "person" && seg.name !== viewerName ? [seg.name.split(" ")[0]] : [])),
    ),
  ];

  /** Long text pasted: kept as a text file, shown as a card that says how many lines it has. */
  const addPasted = (value: string) => {
    nextFileId.current += 1;
    const lines = lineCount(value);
    const file = new File([value], "Pasted text.txt", { type: "text/plain" });
    setFiles((fs) => [...fs, { id: nextFileId.current, file, pasted: { text: value, lines } }]);
  };

  /** "Edit as text": the pasted card goes back into the field, where the caret is. */
  const editPasted = (id: number) => {
    const card = files.find((a) => a.id === id);
    if (!card?.pasted) return;
    setFiles((fs) => fs.filter((a) => a.id !== id));
    const at = Math.min(caret, text.length);
    const value = `${text.slice(0, at)}${card.pasted.text}${text.slice(at)}`;
    list.placeCaret(at + card.pasted.text.length);
    update(value, at + card.pasted.text.length);
    setTall(true);
  };

  const addFiles = (list: FileList | File[] | null) => {
    if (!list || !list.length) return;
    const added = Array.from(list).map((file) => {
      nextFileId.current += 1;
      return { id: nextFileId.current, file, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined };
    });
    setFiles((fs) => [...fs, ...added]);
  };

  const send = () => {
    if (!canSend) return;
    if (dictation.listening) dictation.stop();
    spoken.current = null;
    onSend({
      text: text.trim() ? parseText(text.trim(), people, stories) : [],
      files: files.map((a) => ({
        // In the chat, a pasted text says how long it was.
        name: a.pasted ? `Pasted text (${a.pasted.lines.toLocaleString()} lines).txt` : a.file.name,
        kind: kindOf(a.file),
        preview: a.preview,
      })),
      rebuild: canRebuild && rebuild,
    });
    update("", 0);
    setFiles([]);
    setTall(false);
    setExpanded(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (list.onKeyDown(e)) return;
    // Esc stops dictating; the words stay in the box.
    if (e.key === "Escape" && dictation.listening) {
      e.preventDefault();
      dictation.stop();
      return;
    }
    if (e.key === "Escape" && expanded) {
      e.preventDefault();
      setExpanded(false);
      return;
    }
    // Tab takes the suggestion; with nothing suggested (or Shift+Tab) it moves focus as usual. Esc puts it away, so
    // Tab moves on from then.
    if (ghost && e.key === "Tab" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      takeGhost();
      return;
    }
    if (ghost && e.key === "Escape") {
      e.preventDefault();
      setDismissed(turn);
      return;
    }
    // Enter sends, Shift+Enter is a new line (as in any chat app). ⌘/Ctrl+Enter also sends.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const described = tagged.length > 0 || Boolean(hint);

  return (
    <div className="relative">
      {suggestions.length > 0 && !text && files.length === 0 && !ghost && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                list.placeCaret(s.length);
                update(s, s.length);
              }}
              className="h-8 rounded-full border border-border-card bg-card px-3 text-sm text-foreground transition-colors duration-(--duration-instant) hover:border-border-control hover:bg-hover"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {tagged.length > 0 && (
        <p id={`${COMPOSER_INPUT_ID}-hint`} className="m-0 mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-3 text-xs text-foreground">
          <AtSign aria-hidden="true" size={12} strokeWidth={2} className="flex-none text-muted-foreground" />
          <span>
            {names(tagged)} won’t see this. Messages here go to the agent; to reach {tagged.length === 1 ? "them" : "them all"}, use Messages.
          </span>
        </p>
      )}

      {/* A dictation stop that wasn't yours says why, above the box (nothing sits under it). */}
      {!dictation.listening && dictation.error && (
        <p role="alert" className={`m-0 mb-2 px-3 text-xs text-pretty text-danger-ink ${chat.appear}`}>
          {DICTATION_ERROR[dictation.error]}
        </p>
      )}

      <div
        onDragOver={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`relative rounded-card border bg-card p-2 transition-[border-color] duration-(--duration-fast) ${
          dragging ? "border-primary" : "border-border-card focus-within:border-border-control"
        }`}
      >
        {list.shown.length > 0 && (
          <SuggestionList
            items={list.shown}
            active={list.active}
            label="Stories"
            onHover={list.setActive}
            onChoose={list.choose}
          />
        )}

        {/* "Ask for changes": this message also rebuilds the story. Said in the box, with a way back to a plain note. */}
        {canRebuild && rebuild && (
          <div className={`flex px-1 pt-0.5 pb-1.5 ${chat.appear}`}>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-selected pr-1 pl-2.5 text-xs font-medium text-primary-strong">
              <RefreshCw aria-hidden="true" size={12} strokeWidth={2} />
              Sending this rebuilds the story
              <Tip label="Send it as a note instead">
                <button
                  type="button"
                  aria-label="Don’t rebuild, send it as a note"
                  onClick={() => {
                    onRebuildChange(false);
                    inputRef.current?.focus();
                  }}
                  className="inline-flex size-5 items-center justify-center rounded-full transition-colors duration-(--duration-instant) hover:bg-selected-hover"
                >
                  <X aria-hidden="true" size={12} strokeWidth={2} />
                </button>
              </Tip>
            </span>
          </div>
        )}

        {files.length > 0 && (
          <div className="px-1 pt-1 pb-2">
            <AttachedFiles
              files={files}
              onRemove={(id) => {
                setFiles((fs) => fs.filter((a) => a.id !== id));
                inputRef.current?.focus();
              }}
              onEdit={editPasted}
            />
          </div>
        )}

        {/* Long messages: grow the box to most of the window, or back (Esc too), as ChatGPT's box does. Top right, over
            the column where send sits at the foot. */}
        {(tall || expanded) && (
          <Tip label={expanded ? "Make the box smaller (Esc)" : "Make the box bigger"}>
            <button
              type="button"
              aria-label={expanded ? "Make the box smaller" : "Make the box bigger"}
              aria-expanded={expanded}
              aria-controls={COMPOSER_INPUT_ID}
              onClick={() => {
                setExpanded((x) => !x);
                inputRef.current?.focus();
              }}
              className={`${ICON_BTN_FIXED} absolute top-2 right-2 z-(--z-sticky) size-7`}
            >
              {expanded ? <Minimize2 aria-hidden="true" size={14} strokeWidth={1.75} /> : <Maximize2 aria-hidden="true" size={14} strokeWidth={1.75} />}
            </button>
          </Tip>
        )}

        {/* One row: attach, the words, then the microphone and send. The buttons sit at the foot as the words grow. */}
        <div className="flex items-end gap-1">
          <Tip label="Attach files, screenshots, recordings or logs (or paste, or drop them here)">
            <button
              type="button"
              onClick={() => pickerRef.current?.click()}
              aria-label="Attach files"
              className={`${ICON_BTN} flex-none`}
            >
              <Plus aria-hidden="true" size={18} strokeWidth={1.75} />
            </button>
          </Tip>
          <label htmlFor={COMPOSER_INPUT_ID} className="sr-only">
            Tell PM about {storyRef(storyId)}
          </label>
          {/* The field and the suggestion share one grid cell, so a suggestion longer than a line makes the box taller
              instead of running over the buttons. 4 px above and below: a line of words is as tall as the buttons.
              On touch screens the field itself is 44 px tall, like the buttons there, so a tap anywhere along the
              row's height lands in it. */}
          <div className="grid min-w-0 flex-1 py-1 pl-1 pointer-coarse:py-0">
          <textarea
            id={COMPOSER_INPUT_ID}
            ref={inputRef}
            value={text}
            rows={1}
            onChange={(e) => {
              // Typing while dictating: the keyboard takes over, and what was said stays.
              if (dictation.listening) dictation.stop();
              if (dictation.error) dictation.clearError();
              update(e.target.value, e.target.selectionStart);
              // The text is in the field already, so its full height can be read now.
              setTall(e.target.scrollHeight > FIELD_MAX);
            }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
            onKeyDown={onKeyDown}
            onPaste={(e: ClipboardEvent<HTMLTextAreaElement>) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                addFiles(e.clipboardData.files);
                return;
              }
              const pastedText = e.clipboardData.getData("text/plain");
              if (pastedText.length > LONG_PASTE.chars || lineCount(pastedText) > LONG_PASTE.lines) {
                e.preventDefault();
                addPasted(pastedText);
              }
            }}
            placeholder={ghost ? "" : dictation.listening ? (dictation.onDevice ? "Listening on this device…" : "Listening…") : (placeholder ?? `Tell PM about ${storyRef(storyId)}`)}
            aria-describedby={
              described || canRebuild || ghost
                ? [tagged.length > 0 && `${COMPOSER_INPUT_ID}-hint`, (hint || canRebuild) && `${COMPOSER_INPUT_ID}-note`, ghost && `${COMPOSER_INPUT_ID}-ghost`].filter(Boolean).join(" ")
                : undefined
            }
            className={`field-sizing-content block min-h-6 w-full min-w-0 resize-none bg-transparent pointer-coarse:py-2.5 text-base text-foreground transition-[max-height] duration-(--duration-base) ease-out placeholder:text-muted-foreground focus:outline-none motion-reduce:transition-none [grid-area:1/1] ${
              expanded ? "max-h-[min(60vh,520px)]" : "max-h-40"
            }`}
          />
          {ghost && (
            <p key={ghost} aria-hidden="true" className={`pointer-events-none m-0 line-clamp-2 pointer-coarse:my-2.5 text-base text-pretty text-muted-foreground max-sm:line-clamp-1 [grid-area:1/1] ${chat.labelIn}`}>
              {ghost}
            </p>
          )}
          </div>
          {/* A suggestion showing: the Tab key to use it (pressing it works too). Touch screens have no Tab key, so
              there it says Use. */}
          {ghost && (
            <Tip label="Use suggestion (Tab)">
              <button
                type="button"
                onClick={takeGhost}
                tabIndex={-1}
                aria-label="Use suggestion"
                className={`inline-flex h-8 flex-none items-center rounded-full px-1.5 text-sm text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-hover hover:text-foreground pointer-coarse:h-11 ${TAP}`}
              >
                <kbd className={`${KBD} pointer-coarse:hidden`}>Tab</kbd>
                <span className="hidden px-1 pointer-coarse:inline">Use</span>
              </button>
            </Tip>
          )}
          {/* Dictate, where the browser can turn speech into text. Listening, it turns into a blue pill with a meter
              that follows your voice and a stop square; where the words are made is in its tooltip and the
              placeholder. */}
          {dictation.supported &&
            (dictation.listening ? (
              <Tip label={`Stop dictating (Esc). ${dictation.onDevice ? "Your speech is turned into text on this device." : "Your browser’s speech service turns it into text."}`}>
                <button
                  type="button"
                  aria-pressed="true"
                  onClick={dictation.stop}
                  aria-label="Stop dictating"
                  className={`inline-flex h-8 flex-none items-center gap-2 rounded-full bg-selected px-3 text-primary-strong transition-colors duration-(--duration-instant) hover:bg-selected-hover ${chat.appear}`}
                >
                  <span ref={meter} aria-hidden="true" className="flex h-3.5 items-center gap-0.5" style={{ "--level": 0 } as CSSProperties}>
                    {[0.55, 1, 0.75, 0.4].map((k) => (
                      <span
                        key={k}
                        className="h-full w-0.5 rounded-full bg-current transition-transform duration-(--duration-instant) ease-linear motion-reduce:transition-none"
                        style={{ transform: `scaleY(calc(0.2 + var(--level) * ${0.8 * k}))` }}
                      />
                    ))}
                  </span>
                  <Square aria-hidden="true" size={10} strokeWidth={0} className="fill-current" />
                </button>
              </Tip>
            ) : (
              <Tip label="Dictate: speak, and the words appear here to check before you send">
                <button
                  type="button"
                  aria-pressed="false"
                  onClick={dictate}
                  aria-label="Dictate"
                  className={`${ICON_BTN} flex-none`}
                >
                  <Mic aria-hidden="true" size={16} strokeWidth={1.75} />
                </button>
              </Tip>
            ))}
          <span role="status" className="sr-only">
            {dictation.listening ? `Listening${dictation.onDevice ? " on this device" : ""}. Press Escape to stop.` : ""}
          </span>
          <Tip label={canRebuild && rebuild ? "Send and rebuild (Enter)" : "Send (Enter)"}>
            <button
              type="button"
              onClick={send}
              disabled={!canSend}
              aria-label={canRebuild && rebuild ? "Send and rebuild" : "Send"}
              className={`${TAP} inline-flex size-8 flex-none items-center justify-center rounded-full pointer-coarse:mb-1.5 bg-primary text-white transition-[background-color,color,transform] duration-(--duration-instant) hover:bg-primary-hover active:scale-95 disabled:bg-field disabled:text-faint`}
            >
              {canRebuild && rebuild ? <RefreshCw aria-hidden="true" size={16} strokeWidth={2} /> : <ArrowUp aria-hidden="true" size={16} strokeWidth={2} />}
            </button>
          </Tip>
        </div>

        {dragging && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center justify-center rounded-card bg-card/90 text-sm font-medium text-primary-strong ${chat.appear}`}
          >
            Drop files to attach them
          </div>
        )}
      </div>

      {/* What a note does here (in review, whether sending rebuilds). Not on screen (Shubham, 26 Nov: no line
          under the box); screen readers still hear it as the box's description. */}
      {ghost && (
        <p id={`${COMPOSER_INPUT_ID}-ghost`} className="sr-only">
          Suggested message: “{ghost}”. Press Tab to use it, or Escape to dismiss it.
        </p>
      )}
      {(hint || canRebuild) && (
        <p id={`${COMPOSER_INPUT_ID}-note`} className="sr-only">
          {canRebuild
            ? rebuild
              ? "Sets the story to Approved: Builder rebuilds with your note, Checker checks it again, then you review."
              : "A note gets a reply. It never changes the code; to change it, choose Ask for changes."
            : hint}
        </p>
      )}

      <input
        ref={pickerRef}
        id={COMPOSER_FILES_ID}
        type="file"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
