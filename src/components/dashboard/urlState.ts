import { useSyncExternalStore } from "react";
import { readStoryParam, URL_EVENT } from "./format";

// Browser state read without effects (the server render uses the fallback, then React switches). Shared by the old
// dashboard and the PM chat, which both open a story from ?story=hq-N.

function subscribeUrl(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(URL_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(URL_EVENT, onChange);
  };
}

/** The story in the address (?story=hq-21), or null. */
export const useUrlStory = () => useSyncExternalStore(subscribeUrl, () => readStoryParam(window.location.search), () => null);

const WIDE = "(min-width: 1024px)";
/** 1024 px and wider: a side panel floats over the page instead of covering it. */
export function useIsWide() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}
