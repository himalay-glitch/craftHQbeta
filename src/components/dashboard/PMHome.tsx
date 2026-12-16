import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AnimatePresence } from "framer-motion";
import { Tooltip } from "radix-ui";
import { AskPM } from "@/components/ask/AskPM";
import { ConnectAccountsModal } from "@/components/connect-accounts";
import type { AskData } from "@/types/ask";
import type { Story } from "@/types/dashboard";
import { clearStoryParam, readStoryParam, writeStoryParam } from "./format";
import { useConnectionSetup } from "./setup";
import { StoryPanel, type StoryAction } from "./StoryPanel";
import { storyOutcome } from "./storyActions";
import { Toast, type ToastMessage } from "./Toast";
import { useIsWide, useUrlStory } from "./urlState";

/**
 * The dashboard is the PM chat now (Himalay, 16 Dec): you land on the PM, not on panels of numbers. Three things the
 * old dashboard did stay with it, so they live in this island with the chat:
 * - the connect step (Shubham's modal) still opens over it right after sign-in;
 * - a story link (/dashboard?story=hq-21, from the chat or copied before) opens that story's panel over the chat;
 * - the panel's actions (Accept, Approve…) work as they did, with a toast and Undo.
 * Story links inside the chat open the panel in place instead of reloading the page, so the conversation stays.
 */
export function PMHome({ data, stories: initial }: { data: AskData; stories: Story[] }) {
  const setup = useConnectionSetup();
  const urlStory = useUrlStory();
  const isWide = useIsWide();
  const [stories, setStories] = useState(initial);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastKey = useRef(0);
  const returnFocus = useRef<HTMLElement | null>(null);

  const story = urlStory === null ? undefined : stories.find((s) => s.id === urlStory);

  const showToast = (message: string, action?: ToastMessage["action"]) => {
    toastKey.current += 1;
    setToast({ key: toastKey.current, message, action });
  };

  // A plain click on a story link in the chat: open its panel here (the link still works opened in a new tab).
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as HTMLElement).closest("a");
    if (!link) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname.replace(/\/$/, "") !== "/dashboard") return;
    const id = readStoryParam(url.search);
    if (id === null) return;
    e.preventDefault();
    returnFocus.current = link;
    writeStoryParam(id, urlStory === null ? "push" : "replace");
  };

  // When the panel closes, focus goes back to the link that opened it.
  const open = story !== undefined;
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open && returnFocus.current?.isConnected) returnFocus.current.focus();
    wasOpen.current = open;
  }, [open]);

  const act = (s: Story, action: StoryAction) => {
    const { status, message } = storyOutcome(s, action);
    if (!status) {
      showToast(message);
      return;
    }
    setStories((all) => all.map((x) => (x.id === s.id ? { ...x, status, need: undefined } : x)));
    showToast(message, { label: "Undo", run: () => setStories((all) => all.map((x) => (x.id === s.id ? s : x))) });
    clearStoryParam();
  };

  const copyLink = () => {
    navigator.clipboard
      .writeText(window.location.href)
      .then(() => showToast("Link copied."))
      .catch(() => showToast("Couldn’t copy the link. Copy it from the address bar."));
  };

  return (
    // The story panel's buttons have tooltips, which need a provider around them (as on the old dashboard).
    <Tooltip.Provider delayDuration={400} skipDelayDuration={200}>
      <div onClickCapture={onClickCapture}>
        <AskPM data={data} />
        <AnimatePresence>
          {story && (
            <StoryPanel
              key="story"
              story={story}
              isWide={isWide}
              onClose={clearStoryParam}
              onAct={(action) => act(story, action)}
              onCopyLink={copyLink}
            />
          )}
        </AnimatePresence>
        <Toast toast={toast} onDismiss={() => setToast(null)} offsetRight={story && isWide ? "var(--panel-w)" : "0px"} />
        <ConnectAccountsModal open={setup.open} onClose={setup.close} />
      </div>
    </Tooltip.Provider>
  );
}
