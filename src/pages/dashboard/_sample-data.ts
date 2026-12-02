import { isoDate } from "@/components/dashboard/format";
import type { DashboardData } from "@/types/dashboard";

// The manager's prototype content (crafthq-re.html, Dashboard view: "From the current dashboard
// (Team view, 18 Nov)"), until the dashboard talks to the CraftHQ API.
// (The leading underscore keeps Astro from treating this file as a route.)

/** An ISO date `n` days from today ("2026-12-04"), so the sample deadlines stay near the day you look. */
const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoDate(d);
};

const SAME_REVIEW = "Move the story back to Approved to have this built.";

export const dashboardData: DashboardData = {
  project: "WePop",
  viewer: {
    id: "me",
    name: "Josh",
    initials: "J",
    email: "josh@wepop.app",
    workspace: "Workspace asleep · wakes by itself when a story needs it",
  },
  people: [
    { id: "me", name: "Josh", initials: "J" },
    { id: "deepak", name: "Deepak Tewatia", initials: "DT" },
    { id: "rtdp", name: "rtdp", initials: "R" },
  ],
  version: "v3.0.77",
  about: "Plan, approve and watch work. You decide what gets built; CraftHQ builds it and shows you the result.",
  nextStoryId: 58,
  done: 6,
  totalStories: 43,
  queued: 0,
  loopTick: "just now",
  running: [
    { id: 35, title: "Tell the host when you’ll arrive", status: "In review", updated: "just now" },
    { id: 34, title: "Check in at the door", status: "In review", updated: "just now" },
    { id: 32, title: "Add a “Your devices” row to Settings", status: "In review", updated: "4m ago" },
    { id: 27, title: "what have we built out in PWA", status: "In review", updated: "just now" },
    { id: 26, title: "Home feed states: loading, empty, error, offline", status: "In review", updated: "2m ago" },
    { id: 25, title: "Phone sign-up and verification code", status: "In review", updated: "2m ago" },
    { id: 24, title: "Invite-only gate and waitlist form", status: "In review", updated: "2m ago" },
    { id: 57, title: "Test Story-add sample demo text on login page", status: "In progress", updated: "" },
    { id: 54, title: "Your calendar: see your upcoming plans", status: "In progress", updated: "1m ago" },
  ],
  // This week's merges (the same four Ask PM talks about).
  shipped: [
    { id: 5, title: "Home feed: upcoming events near you", when: "2h ago" },
    { id: 31, title: "Invite friends to an event by link", when: "yesterday" },
    { id: 19, title: "Profile photo upload", when: "Tuesday" },
    { id: 16, title: "RSVP with a guest count", when: "Monday" },
  ],
  activity: [
    { id: "a1", title: "Agent run started", detail: "reply: Check in at the door", storyId: 34, updated: "just now" },
    { id: "a2", title: "Agent run started", detail: "reply: Tell the host when you’ll arrive", storyId: 35, updated: "just now" },
    { id: "a3", title: "Agent run started", detail: "reply: what have we built out in PWA", storyId: 27, updated: "just now" },
  ],
  stories: [
    // Stuck: not being picked up. Each says what it is waiting on.
    {
      id: 21,
      title: "Test story",
      status: "approved",
      need: "stuck",
      action: "Preview could not start. Start its preview again, then add a note.",
    },
    {
      id: 2,
      title: "Android: change the greeting to Hello from WePop native",
      status: "approved",
      need: "stuck",
      action: "Waiting on an admin. Retrying the full check at 18 Nov, 11:43 UTC.",
    },

    // Review
    {
      id: 43,
      title: "Creation flow revision",
      status: "in_review",
      need: "review",
      waitingOn: "You",
      owner: "E",
      action: "Move the story back to Approved to have the merge, checks and preview restart run.",
      updated: "just now",
      updatedMinutes: 0,
      checks: { passed: 24, total: 24 },
    },
    {
      id: 33,
      title: "Event Discuss tab: posts, replies and likes",
      status: "in_review",
      need: "review",
      waitingOn: "You",
      owner: "S",
      action: "Move the story back to Approved to get main merged, checks re-run, and the preview rebuilt with the seed data.",
      updated: "just now",
      updatedMinutes: 0,
      checks: { passed: 18, total: 18 },
    },
    {
      id: 52,
      title: "Explore: discovery (search + browse, list + map)",
      status: "in_review",
      need: "review",
      waitingOn: "You",
      owner: "P",
      action: SAME_REVIEW,
      updated: "2m ago",
      updatedMinutes: 2,
      checks: { passed: 31, total: 31 },
    },
    {
      id: 53,
      title: "View your profile",
      status: "in_review",
      need: "review",
      waitingOn: "You",
      owner: "S",
      action: SAME_REVIEW,
      updated: "3m ago",
      updatedMinutes: 3,
      checks: { passed: 12, total: 12 },
    },
    {
      id: 44,
      title: "Event Details Page",
      status: "in_review",
      need: "review",
      waitingOn: "You",
      owner: "E",
      action: SAME_REVIEW,
      updated: "3m ago",
      updatedMinutes: 3,
      checks: { passed: 20, total: 20 },
    },

    // Decision: the agent's questions. The first three are real ones from WePop's live board (2 Dec), in the agent's
    // own words: each answer is its sentence split into the choice and the rest, the context leads with the deciding
    // fact, and the recommendation, its reason and the default are the agent's. They're the deck's first three cards,
    // in that order. The last two test the rest: a recommendation that isn't the first answer, five answers, and a
    // question with no recommendation at all.
    {
      id: 7,
      title: "Chat: Poll in “Add to chat”",
      status: "planning",
      need: "decision",
      waitingOn: "You",
      owner: "DT",
      updated: "5h ago",
      updatedMinutes: 300,
      question: {
        text: "Poll in “Add to chat”: what must the first version do?",
        context:
          "A working poll needs a poll table with votes, three new API routes, live counts, and a poll card inside a chat message, which the design system hasn’t drawn yet, so it’s more than cheap. You asked to confirm Poll’s bar before real time goes into it. The Poll tile is in the sheet now and says “Coming soon”.",
        facts: ["This week", "Global", "For business"],
        options: [
          {
            label: "Keep Poll as “Coming soon” for now",
            detail:
              "Build it as its own story with this bar: a question and 2 to 7 options, one vote each that can change until it closes, live counts, anyone who may post can start one, and its maker or the host closes it.",
          },
          { label: "Build the poll in this story now", detail: "After the designer draws the poll card." },
          { label: "Take the Poll tile off the sheet", detail: "Until a poll exists." },
        ],
        recommended: { option: 0, why: "The rest of this story is ready, and the poll needs a drawing and a contract of its own." },
        fallback: { option: 0, by: inDays(2), note: "nothing more is built here" },
      },
    },
    {
      id: 20,
      title: "Explore: “No match nearby”",
      status: "planning",
      need: "decision",
      waitingOn: "You",
      owner: "R",
      updated: "3d ago",
      updatedMinutes: 3 * 1440,
      question: {
        text: "Should Explore’s normal results stop at 10 km?",
        context:
          "Today Explore searches everywhere, at any distance, so “No match in your area” never happens. For “No match nearby” to mean something, the normal list has to stop at 10 km from your area, as Home does, still keeping posts with no map point. Matches more than 10 km away then leave the normal list, and show under “Found further out” only when nothing is nearby, up to 50 km. The story asks for a 10 km trigger and also for no change to the normal list, so it isn’t settled.",
        facts: ["This week", "Global", "For business", "Easy to undo"],
        options: [
          {
            label: "Stop at 10 km, as Home does",
            detail: "Explore’s Top, Events and Ideas lists stop at 10 km. When that is empty, “Found further out” shows matches 10 to 50 km away.",
          },
          {
            label: "Keep searching everywhere",
            detail: "“No match nearby” and the 10 to 50 km list replace the normal list only when none of the matches is within 10 km.",
          },
          { label: "Hold this story", detail: "Until the map story lets people search an area they pick." },
        ],
        recommended: { option: 0, why: "One rule for Home and Explore is simplest, and every list stays honest." },
        fallback: { option: 0, by: inDays(-2) },
      },
    },
    {
      id: 28,
      title: "Chat: the “Add to chat” sheet",
      status: "planning",
      need: "decision",
      waitingOn: "You",
      owner: "MS",
      updated: "2h ago",
      updatedMinutes: 120,
      question: {
        text: "Which tiles should the chat’s “Add to chat” sheet show?",
        context:
          "The story asks for all eight designed tiles; the chat spec says to build only Announcement, Poll and Place. In the story only Announcement works, and the other seven (Album, Camera, Gifs, Poll, Place, Calendar, File) are greyed out with “Coming soon”. The spec never shows the media tiles in phase 1 (text-only chat) and asks for the tile list to be confirmed, and the design system removed the greyed-out tile state. Choosing A changes both, and iOS and Android will follow it. Nothing can be uploaded under any option.",
        facts: ["This week", "Global", "For business"],
        options: [
          { label: "All eight tiles", detail: "Seven say “Coming soon”, the same as the event page’s Discuss and Media tabs." },
          { label: "The spec as written", detail: "Announcement only for now. Guests get no + button." },
          { label: "Announcement, Poll and Place", detail: "Poll and Place say “Coming soon”. No media tiles." },
        ],
        recommended: { option: 0, why: "It is what the story asks for, matches the drawing, and sends no media." },
        fallback: { option: 0, by: inDays(0), note: "the spec’s tile rule is updated in the same change" },
      },
    },
    {
      id: 41,
      title: "Crew size and check-in",
      status: "planning",
      need: "decision",
      waitingOn: "You",
      owner: "MS",
      updated: "8d ago",
      updatedMinutes: 8 * 1440,
      question: {
        text: "How many people can join one crew?",
        context: "Check-in at the door counts a crew as one group, so its size sets how long the queue gets.",
        options: [
          { label: "Up to 8, the host included", detail: "Fits a table at most venues." },
          { label: "Up to 6", detail: "Shorter queues; bigger groups split into two crews." },
          { label: "The host sets the limit", detail: "Between 2 and 20, chosen when the crew is made." },
          { label: "Up to 12", detail: "Room for a whole team." },
          { label: "No limit", detail: "Check-in still counts each person." },
        ],
        recommended: { option: 2, why: "Venues differ, and the host knows the room." },
        fallback: { option: 2, by: inDays(5) },
      },
    },
    {
      id: 42,
      title: "Android: show Welcome to WePop on the first screen",
      status: "planning",
      need: "decision",
      waitingOn: "You",
      owner: "R",
      updated: "10d ago",
      updatedMinutes: 10 * 1440,
      question: {
        text: "Should the welcome greet people by name?",
        options: [
          { label: "Yes, by first name", detail: "“Welcome to WePop, Josh”." },
          { label: "No, the same for everyone", detail: "“Welcome to WePop”." },
        ],
      },
    },

    // Planning
    {
      id: 30,
      title: "Loop handover test: answers follow the story owner",
      status: "planning",
      need: "planning",
      waitingOn: "You",
      owner: "DT",
      action: "Carry on with the handover test. This is a test story, so nothing gets built or approved.",
      updated: "8d ago",
      updatedMinutes: 8 * 1440,
    },
    {
      id: 6,
      title: "Fill it in by hand, and when the AI fails",
      status: "planning",
      need: "planning",
      waitingOn: "You",
      owner: "DT",
      action: "Ready to approve. Nothing needs your input; press Approve.",
      updated: "8d ago",
      updatedMinutes: 8 * 1440,
    },

    // Triage
    {
      id: 29,
      title: "PARKED: Make it happen, turn an idea into an event",
      status: "planning",
      need: "triage",
      waitingOn: "You",
      owner: "MS",
      updated: "8d ago",
      updatedMinutes: 8 * 1440,
    },
    {
      id: 22,
      title: "TEST: wake on planning",
      status: "planning",
      need: "triage",
      waitingOn: "You",
      owner: "R",
      updated: "11d ago",
      updatedMinutes: 11 * 1440,
    },

    // Say what to do next
    {
      id: 23,
      title: "Onboarding value slider and language switch",
      status: "planning",
      need: "next",
      waitingOn: "rtdp",
      owner: "R",
      meta: "Status planning; last step: build finished",
      updated: "9d ago",
      updatedMinutes: 9 * 1440,
    },
    {
      id: 3,
      title: "Sample Story",
      status: "planning",
      need: "next",
      waitingOn: "rtdp",
      owner: "R",
      meta: "Status planning; last step: planning finished",
      updated: "10d ago",
      updatedMinutes: 10 * 1440,
    },
    {
      id: 4,
      title: "Test with a PR",
      status: "new",
      need: "next",
      waitingOn: "Deepak Tewatia",
      owner: "DT",
      meta: "Status new; last step: planning finished",
      updated: "20d ago",
      updatedMinutes: 20 * 1440,
    },

    // With the agent (no one needs to act): reachable from search and the details panel.
    { id: 35, title: "Tell the host when you’ll arrive", status: "in_review" },
    { id: 34, title: "Check in at the door", status: "in_review" },
    { id: 32, title: "Add a “Your devices” row to Settings", status: "in_review" },
    { id: 27, title: "what have we built out in PWA", status: "in_review" },
    { id: 26, title: "Home feed states: loading, empty, error, offline", status: "in_review" },
    { id: 25, title: "Phone sign-up and verification code", status: "in_review" },
    { id: 24, title: "Invite-only gate and waitlist form", status: "in_review" },
    { id: 57, title: "Test Story-add sample demo text on login page", status: "in_progress" },
    { id: 54, title: "Your calendar: see your upcoming plans", status: "in_progress" },
  ],
};
