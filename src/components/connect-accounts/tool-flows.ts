import type { ToolAuth, ToolPlace } from "@/types/connections";
import type { TicketTool } from "@/components/stories/imports";

/**
 * How each ticket tool connects, and what it holds, the way the tools themselves work (checked 14 Dec 2026):
 * - Jira: Atlassian's own page, where you sign in and choose a site, then CraftHQ asks which projects to read.
 * - Linear and Asana: their own page, with the workspace; then the teams (Linear) or projects (Asana).
 * - ClickUp: its own page, where you tick the workspaces to share; then the lists.
 * - Trello: its own "Allow" page; then the boards.
 * - Shortcut: no sign-in for other apps, so an API token made in Shortcut is pasted in; then the teams.
 * - GitHub Issues: no sign-in of its own, it reads through the GitHub connection; then the repositories.
 * Sample places and counts until the backend lists the real ones.
 */
export interface ToolFlow {
  auth: ToolAuth;
  /** The card's line before it's connected: what comes in from it (DESIGN.md §6.6: what CraftHQ does with it). */
  brings: string;
  /** Who it's signed in as, in the sample (oauth tools). */
  account?: string;
  /** The sites or workspaces the tool's own page offers; the first is picked unless you change it. */
  sites?: { noun: "site" | "workspace"; names: string[]; /** Its page lets you tick several (ClickUp). */ several?: boolean };
  /** What its places are called. */
  place: { one: string; many: string };
  /** What it calls a label. */
  label: "label" | "tag";
  places: ToolPlace[];
}

export const TOOL_FLOWS: Record<string, ToolFlow> = {
  jira: {
    auth: "oauth",
    brings: "Issues come in as stories",
    account: "josh@wepop.app",
    sites: { noun: "site", names: ["wepop.atlassian.net", "wepop-labs.atlassian.net"] },
    place: { one: "project", many: "projects" },
    label: "label",
    places: [
      { id: "WEP", key: "WEP", name: "WePop app", open: 24 },
      { id: "OPS", key: "OPS", name: "Operations", open: 8 },
      { id: "MKT", key: "MKT", name: "Marketing site", open: 5 },
    ],
  },
  linear: {
    auth: "oauth",
    brings: "Issues come in as stories",
    account: "josh@wepop.app",
    sites: { noun: "workspace", names: ["WePop"] },
    place: { one: "team", many: "teams" },
    label: "label",
    places: [
      { id: "WEP", key: "WEP", name: "WePop", open: 12 },
      { id: "DES", key: "DES", name: "Design", open: 4 },
    ],
  },
  github: {
    auth: "github",
    brings: "Issues, through your GitHub connection",
    place: { one: "repository", many: "repositories" },
    label: "label",
    places: [
      { id: "wepop/wepop-app", name: "wepop/wepop-app", open: 9 },
      { id: "wepop/website", name: "wepop/website", open: 3 },
      { id: "wepop/design-tokens", name: "wepop/design-tokens", open: 1 },
    ],
  },
  asana: {
    auth: "oauth",
    brings: "Tasks come in as stories",
    account: "josh@wepop.app",
    sites: { noun: "workspace", names: ["WePop"] },
    place: { one: "project", many: "projects" },
    label: "tag",
    places: [
      { id: "product", name: "WePop product", open: 14 },
      { id: "launch", name: "Launch plan", open: 6 },
    ],
  },
  clickup: {
    auth: "oauth",
    brings: "Tasks come in as stories",
    account: "josh@wepop.app",
    sites: { noun: "workspace", names: ["WePop", "WePop studio"], several: true },
    place: { one: "list", many: "lists" },
    label: "tag",
    places: [
      { id: "product", name: "Product", open: 11 },
      { id: "bugs", name: "Bugs", open: 7 },
    ],
  },
  trello: {
    auth: "oauth",
    brings: "Cards come in as stories",
    account: "josh@wepop.app",
    place: { one: "board", many: "boards" },
    label: "label",
    places: [
      { id: "wepop", name: "WePop board", open: 9 },
      { id: "ideas", name: "Ideas", open: 15 },
    ],
  },
  shortcut: {
    auth: "token",
    brings: "Stories come in, with an API token",
    place: { one: "team", many: "teams" },
    label: "label",
    places: [
      { id: "product", name: "Product", open: 10 },
      { id: "mobile", name: "Mobile", open: 6 },
    ],
  },
};

/** The label (or tag) a ticket gets to come in by itself. */
export const INTAKE_LABEL = "crafthq";

/** Where Shortcut explains making an API token: its own help page, since its settings address includes the workspace. */
export const SHORTCUT_TOKEN_HELP = "https://help.shortcut.com/hc/en-us/articles/205701199-Shortcut-API-Tokens";

/**
 * What CraftHQ will be able to do with a tool, said before and while connecting (DESIGN.md §6.6: up to three plain
 * bullets). The same lines are on the tool's approval page.
 */
export function doesFor(tool: Pick<TicketTool, "reads">): string[] {
  return [
    `Read ${tool.reads}.`,
    "Turn a ticket into a story here, with a link back to it.",
    "Change a ticket only if you turn that on: move it as its story moves, or add the pull request link.",
  ];
}
