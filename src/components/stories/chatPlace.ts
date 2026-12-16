// Where each story's chat was left (Shubham, 14 Dec: "if user comes again then show them directly the chat where they
// were last time"). Kept in this browser, one place per story: the message at the top of the view and how far below the
// top it sat, or the end of the chat. A return visit opens there; one that ended at the bottom opens at the newest
// message, so anything new since is in view.

export type ChatPlace = { end: true } | { end: false; entry: string; offset: number };

const KEY = "crafthq:story-chat-place";
// Within this of the bottom counts as the end, as the chat's own follow does.
const NEAR_END = 80;

function places(): Record<string, ChatPlace> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, ChatPlace>;
  } catch {
    return {};
  }
}

/** Where this story's chat was left last time, if it's been opened in this browser before. */
export function chatPlaceOf(id: number): ChatPlace | undefined {
  return places()[id];
}

export function saveChatPlace(id: number, place: ChatPlace) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...places(), [id]: place }));
  } catch {
    // Storage blocked: the chat opens at its newest message next time, nothing else.
  }
}

// From 768 px the chat scrolls in its own box; below it the page scrolls.
const ownScroll = (box: HTMLElement) => box.scrollHeight > box.clientHeight + 1;
const viewTop = (box: HTMLElement) => (ownScroll(box) ? box.getBoundingClientRect().top : 0);

/** Where the chat is now: the first message still showing at the top, or the end. */
export function readChatPlace(box: HTMLElement): ChatPlace {
  const gap = ownScroll(box)
    ? box.scrollHeight - box.scrollTop - box.clientHeight
    : document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
  if (gap < NEAR_END) return { end: true };
  const top = viewTop(box);
  for (const el of box.querySelectorAll<HTMLElement>("[data-entry]")) {
    const r = el.getBoundingClientRect();
    if (r.bottom > top && el.dataset.entry) return { end: false, entry: el.dataset.entry, offset: Math.round(r.top - top) };
  }
  return { end: true };
}

/** Scrolls the chat back to a kept place, at once. False when it opens at its newest message instead: left at the end
 *  (phones scroll the page there; from 768 px the chat's box opens at the end by itself), or the message is gone. */
export function putChatAt(box: HTMLElement, place: ChatPlace) {
  if (place.end) {
    if (!ownScroll(box)) window.scrollTo({ top: document.documentElement.scrollHeight });
    return false;
  }
  const el = [...box.querySelectorAll<HTMLElement>("[data-entry]")].find((e) => e.dataset.entry === place.entry);
  if (!el) return false;
  const by = el.getBoundingClientRect().top - viewTop(box) - place.offset;
  if (ownScroll(box)) box.scrollTop += by;
  else window.scrollTo({ top: window.scrollY + by });
  return true;
}
