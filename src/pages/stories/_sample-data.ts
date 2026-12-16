import { dashboardData } from "@/pages/dashboard/_sample-data";
import type { StoriesData, StoryItem } from "@/types/stories";
import { DEMO_STORY } from "@/components/stories/journey";

// The dashboard's sample stories, so both pages show the same project, until this page talks to the
// CraftHQ API (GET /api/stories). The finished ones below are placeholders so the Done group can be
// reviewed; the dashboard's sample has none.
// (The leading underscore keeps Astro from treating this file as a route.)

export const finished: StoryItem[] = [
  { id: 1, title: "Sign up with your email", status: "done", owner: "DT", updated: "12d ago", updatedMinutes: 12 * 1440, outcome: "merged", pr: { state: "merged", number: 103 } },
  { id: 5, title: "Home feed: upcoming events near you", status: "done", owner: "R", updated: "2h ago", updatedMinutes: 120, outcome: "merged", pr: { state: "merged", number: 115 } },
  { id: 8, title: "Event card: date, place and host", status: "done", owner: "DT", updated: "9d ago", updatedMinutes: 9 * 1440, outcome: "done" },
  // Its pull request was closed on GitHub without merging: the team chose another way.
  { id: 12, title: "Share an event to WhatsApp", status: "done", owner: "R", updated: "5d ago", updatedMinutes: 5 * 1440, outcome: "closed", pr: { state: "closed", number: 136 } },
  { id: 9, title: "Old onboarding carousel", status: "cancelled", owner: "R", updated: "14d ago", updatedMinutes: 14 * 1440 },
];

// Laid over the dashboard's stories by ID, so its file is never edited (the dashboard lays it over its own list too).
// Robots at work right now, matching the dashboard's sample: two builds, and three replies on stories in review (its
// "Agent run started" activity). Minutes, not times: this page is rendered ahead of time, and the browser turns them
// into times. Then the Pull request column (Shubham, 26 Nov): hq-53's is ready for Deepak to merge. hq-26 and hq-25 are
// the conflict example ("Rebase to main", Shubham, 14 Dec, replacing the 27 Nov one): two stories change the same
// lines. hq-25 is Skye's (his Ajay), in Pull request with Deepak; hq-26 is yours (his Vijay), in review. hq-26's demo
// strip has Deepak merge hq-25: hq-26 is compared with main straight away, the conflict card shows while you review,
// "Resolve conflict and rebuild" keeps both sides and rebuilds the preview, and creating the pull request tells Skye,
// because it changes lines hq-25 wrote. The refused update ("Reconnect GitHub") is still shown on hq-35's demo. And
// stories that change the same part say so from the start, on the board.
export const working: Record<number, Partial<StoryItem>> = {
  57: { live: { phase: "implement", minutesAgo: 4 } },
  // Stalled (20 Nov notes: a story read "Working" an hour after its last activity): Builder started checking the screens
  // and then said nothing for 41 minutes. The page says it has gone quiet and offers a restart.
  54: { live: { phase: "ui-check", minutesAgo: 64, quietMinutes: 41 } },
  // Esha's: in hq-100's demo it merges first and changes the same lines, so she's told when hq-100's pull request is
  // created (14 Dec).
  34: { live: { phase: "reply", minutesAgo: 0 }, owner: "E" },
  // hq-35, the live story from 17–25 Nov (Shubham, 26 Nov): back in review after a rebuild, waiting for you, with its pull
  // request #38 still on the version before it, as it was for Aakash. So it's under Mine on the dashboard, and its page
  // plays a demo of how main moving on under it is handled now (MainDemo), starting with "Update pull request".
  35: {
    status: "in_review",
    need: "review",
    waitingOn: "You",
    owner: "J",
    action: "Try the preview, then update pull request #38.",
    pr: { state: "open", number: 38 },
    main: { behind: [], checked: "1h ago" },
    updated: "just now",
    updatedMinutes: 0,
  },
  27: { live: { phase: "reply", minutesAgo: 0 } },
  53: { status: "pull_request", need: undefined, waitingOn: undefined, pr: { state: "open", number: 259, merge: "ready" } },
  26: {
    status: "in_review",
    need: "review",
    waitingOn: "You",
    owner: "J",
    action: "Try the preview, then create the pull request.",
    main: { behind: [], checked: "1h ago" },
    overlaps: [25],
    updated: "6m ago",
    updatedMinutes: 6,
  },
  25: {
    status: "pull_request",
    need: undefined,
    waitingOn: undefined,
    owner: "S",
    pr: { state: "open", number: 175, merge: "ready" },
    overlaps: [26],
    updated: "20m ago",
    updatedMinutes: 20,
  },
  33: { overlaps: [44] },
  44: { overlaps: [33] },
  // hq-43: the live product's hq-63, "View someone else's profile" (Shubham, 30 Nov: "use this story as it is there"),
  // so a long description can be seen in Story details. Its words as the live story has them. Its conversation is in
  // _threads.ts.
  43: {
    title: "View someone else's profile",
    owner: "S",
    why: "The page that someone views when they tap a name on a card, in a guest list or in a chat.",
    detail: [
      `Building off of story hq-53 for viewing your own profile, this story will build the other half for the profile you see when you look at someone else. It shows who they are, what they've made, and what they've shared, and gives you three actions: Follow, Message, Share. This is similar to viewing other people’s Instagram profiles. It should look as close to your own profile as possible, so people only have to learn one layout. The differences are which actions appear and what you're allowed to see. The page leads with events, not photos, because WePop is an events app, not a photo app. One rule matters more than the rest, and it is the reason this is a separate story. This screen shows what the owner chose to share with this viewer, not a copy of the owner's own profile with some parts hidden. Your own profile has an owner-only tab of everything you're going to, interested in, saved, drafted, been shared and been invited to. It also shows your improvement reviews and every field you filled in. None of that may reach another person. Where it opens from. Tapping a person's avatar or name anywhere in the app: the creator line on a card or event page, an attendee or guest list, Connections, a chat or DM header. Tapping your own name opens your own profile, not this screen. What is on the page. The layout is the same as your own profile, with these differences. Top bar: their username with a chevron (haeun_02), then Share and More (⋯) on the right. There is no calendar or edit icon; those are owner-only. Identity block: avatar, display name, and three stats, each tappable:`,
      ``,
      `- Followers / 팔로워 opens Connections`,
      `- Events / 이벤트 opens Profile events`,
      `- Moments / 모먼트 goes to the Media tab When they have ratings, a small ★ 4.9 chip sits next to their name and opens Ratings & reviews. Two buttons, side by side:`,
      `- Follow / 팔로우 (primary). After tapping it becomes Following / 팔로잉 (secondary), and tapping that unfollows.`,
      `- Message / 메시지 (secondary, chat icon). Opens the 1:1 DM thread with them. Bio, cut off at two lines, with See full profile / 프로필 전체 보기 underneath. Member of / 소속: the orgs they belong to. Tapping one opens the org profile. Section tabs, in the same order as your own profile minus the owner-only one: Created, then Media.`,
      `- Created: heading Events & ideas / 만든 이벤트 · 아이디어, with a card/list view toggle.`,
      `- Media: heading Moments / 모먼트, a 3-column grid with "+N" on the last tile. There is no Add Moments button. Full profile (opened from See full profile). Read-only, with no edit icon. It shows, in order:`,
      `- the photo grid`,
      `- the intro`,
      `- facts: Age / 나이, Gender / 성별, Location / 위치 (general area only), MBTI`,
      `- Languages / 언어`,
      `- Interests / 관심사: six shown, then +N, which expands; Less / 접기 collapses`,
      `- Member of / 소속: each org with the person's role in it Private profiles. When the owner has turned on Private profile and the viewer is not an approved follower:`,
      `- The top of the page still shows: the top bar, avatar, name, stats, the Follow and Message buttons, and the two-line bio.`,
      `- The full profile is locked. See full profile is not shown, and the full-profile data is not returned.`,
      `- Below the bio, the tabs and their content are replaced by a lock panel:`,
      `  - 🔒 This profile is private / 비공개 프로필이에요`,
      `  - Follow to see their events, moments and full profile. / 팔로우하면 이벤트, 모먼트, 전체 프로필을 볼 수 있어요. (proposed)`,
      `- Follow becomes a request. Follow / 팔로우 changes to Requested / 요청됨 (proposed) after tapping. Tapping Requested cancels the request. Once the owner approves, the button becomes Following and the full page opens.`,
      `- Stat counts still show, but the Followers and Events lists don't open until the viewer is approved. (assumed, like Instagram)`,
      `- The server enforces all of this. For a viewer who isn't approved, the response carries only the top-of-page fields and the follow status. Bio beyond the snippet, full-profile fields, Created items and moments are left out.`,
      `- Unfollowing a private profile returns the viewer to the locked view straight away. What an approved viewer can see is still decided per field and per item, on the server.`,
      `- Fields the owner hid stay hidden. Settings → What my profile shows (for example, Age hidden, MBTI hidden). A hidden field is left out of the response. Its cell is removed; do not show a placeholder or a lock.`,
      `- Attendance is never shown by default. The owner's section limits ("Who sees what") are: Moments Everyone, Created Everyone, Joined (upcoming) Just me, Joined (attended) Followers. This screen follows those limits exactly. In particular, the All filter on Profile events must not leak events they went to but didn't host.`,
      `- Each item is shown according to the viewer's own access. A followers-only event in their Created tab shows to a non-follower as the gated card. Org-only and invite-only events the viewer can't access are left out entirely.`,
      `- Reviews are positive only. Ratings & reviews on someone else's profile shows the score, the bar chart and positive reviews only, with the note Every review is anonymous. / 모든 후기는 익명이에요. Improvement reviews are never sent for anyone but the owner.`,
      `- Phone number and email never appear. Blocking. If either person has blocked the other, the profile does not exist for the viewer: the same response and the same empty state as a profile that doesn't exist. Never show "you've been blocked." More (⋯). Opens a menu with Report and Block, each handing off to its own flow. Share. Opens the existing outside-the-app share sheet with a link to the profile. Not this story: approving or declining follow requests (the owner's side), Connections list, Profile events list, the full Reviews page, DM thread, Report and Block flows, org profile. This story renders their entry points and routes to them.`,
    ].join("\n"),
  },
  // A story written the long way, with a pasted spec: the chat folds it to four lines and Story details shows it all
  // (Shubham, 26 Nov).
  // hq-28: the live product's "create a login screen" (hq-73), the example of a first decision (Shubham, 26 Nov).
  28: {
    why: "Nothing more, just a minimal login screen with a few ways in: social accounts, a one-time code, and a username and password.",
  },
  23: {
    why: "New people drop off on the second onboarding screen; most of them never see what WePop is for.",
    detail: [
      "The onboarding today is three static screens and a Skip button. In last month's numbers, 61% of new people leave on screen two, and the ones who stay pick their language only after they've signed up, in Settings. We want onboarding to show the value in the first ten seconds and to speak their language from the first screen.",
      "## Value slider",
      "- Replace the three screens with one horizontal slider of four cards: find events near you, go with friends, host your own, get reminded.",
      "- Each card is an illustration, a headline of at most six words and one line under it.",
      "- Swipe on phones; arrow buttons and the keyboard on the web. Dots under the slider show where you are.",
      "- The last card's button is “Get started”; every card keeps Skip in the top corner.",
      "## Language switch",
      "1. A language button sits in the top corner of every onboarding card, beside Skip.",
      "2. It opens a short list: English, हिन्दी, मराठी, தமிழ். The phone's own language is chosen first when it's one of these.",
      "3. Changing it changes the cards at once, with no reload, and the choice carries into sign-up and the app.",
      "Copy for all four languages is in the onboarding sheet: https://docs.google.com/spreadsheets/d/wepop-onboarding-copy. Illustrations are in the attached files. Keep the slider working with the screen reader: each card is announced with its place, “2 of 4”.",
      "Out of scope: the sign-up form itself, and choosing interests (that's hq-29).",
    ].join("\n\n"),
    files: ["onboarding-cards.png", "language-menu.png"],
  },
};

/** The one person with GitHub access, who checks and merges every pull request (Deepak Tewatia). */
export const MERGER = "DT";

// Teammates behind the owners' initials in the sample stories, so names show on the story page.
const teammates = [
  { id: "skye", name: "Skye Rao", initials: "S" },
  { id: "esha", name: "Esha Nair", initials: "E" },
  { id: "pranav", name: "Pranav Iyer", initials: "P" },
  { id: "meera", name: "Meera Shah", initials: "MS" },
];

export const storiesData: StoriesData = {
  project: dashboardData.project,
  viewer: dashboardData.viewer,
  people: [...dashboardData.people, ...teammates],
  // hq-100, the demo story (Shubham, 2 Dec): new on the board, and everything a story can do on its page (journey.ts).
  stories: [...dashboardData.stories.map((st) => ({ ...st, ...working[st.id] })), ...finished, DEMO_STORY],
  nextStoryId: dashboardData.nextStoryId,
  merger: MERGER,
};
