/** Outside services a workspace connects, in the order people connect them: GitHub, then Claude. */
export type ConnectionService = "github" | "claude";

/**
 * How a service connects (DESIGN.md §6.6):
 * - "oauth": the provider's page opens in a popup and hands back to CraftHQ by itself (GitHub).
 * - "code": the person signs in on the provider's page, which then shows a code they paste into
 *   CraftHQ (Claude). It's the code that page shows, never a sign-in code from an email.
 */
export type ConnectionMethod = "oauth" | "code";

/**
 * A connection's state on the server. The modal adds two short-lived states of its own
 * (DESIGN.md §6.6): "connecting" while a request is in flight, and "failed" after one fails.
 */
export type ConnectionStatus = "not_connected" | "connected" | "needs_attention";

export interface Connection {
  service: ConnectionService;
  method: ConnectionMethod;
  /** GitHub can also connect with a developer token instead, for development environments. */
  acceptsToken?: boolean;
  /** Required connections must be made before the robots can start work. */
  required: boolean;
  status: ConnectionStatus;
  /** The connected account, e.g. "@octocat" on GitHub. Present once connected. */
  account?: string;
  /**
   * How CraftHQ reaches GitHub: through the CraftHQ app the organization installed ("app"), or
   * through the person's developer token ("token").
   */
  via?: "app" | "token";
  /** How many repositories CraftHQ can reach. 0 means connected, but no repositories yet. */
  repositories?: number;
  /** The last four characters of a saved developer token. The full token is never sent back. */
  tokenLast4?: string;
  /** Why the connection needs attention, e.g. "Access expired". Present only with "needs_attention". */
  reason?: string;
  /** When it was connected, as YYYY-MM-DD ("since 19 Nov" in Settings › GitHub). Present once connected. */
  connectedAt?: string;
  /** Claude: the subscription the agents' work runs on ("Max"). Present once connected. */
  plan?: string;
}

/**
 * One repository GitHub lets CraftHQ reach, as checked after GitHub connects: whether the Developer can push its own
 * branch there and open the pull request. GET /api/connections/github/repositories.
 */
export interface RepositoryAccess {
  /** "owner/name". */
  name: string;
  push: boolean;
  pullRequest: boolean;
  /** Why it can't, as a sentence the UI shows as it is. Present only when push or pullRequest is false. */
  reason?: string;
}

/** Body of GET /api/connections/github/repositories. */
export interface RepositoriesResponse {
  repositories: RepositoryAccess[];
  /** Reachable repositories not listed (a developer token reaches every repository its owner can). */
  more?: number;
}

/** Body of GET /api/connections. Connections come back in the order people should connect them. */
export interface ConnectionsResponse {
  connections: Connection[];
}

/** Body of POST /api/connections/[service]/start: the page to open so the person can sign in. */
export interface SignInStartResponse {
  url: string;
}

/** Body sent to POST /api/connections/[service] by services that connect with a code. */
export interface ConnectWithCodeBody {
  code: string;
}

/** Body sent to POST /api/connections/github to connect with a developer token instead. */
export interface ConnectWithTokenBody {
  token: string;
}

/** Body of a successful POST or DELETE /api/connections/[service]. */
export interface ConnectionResponse {
  connection: Connection;
}

/**
 * The channel a provider's callback page uses to tell an open modal how sign-in ended. It works even
 * when the provider's page cuts the link between the sign-in window and the app.
 */
export const CONNECTIONS_CHANNEL = "crafthq-connections";

/** What the callback page sends on CONNECTIONS_CHANNEL when a sign-in window finishes. */
export interface ConnectionBroadcast {
  service: ConnectionService;
  outcome: "connected" | "cancelled" | "failed";
  /** A sentence the modal can show, for "failed". */
  message?: string;
}

/** Error payload returned by the /api/connections routes on a non-2xx response. */
export interface ConnectionErrorBody {
  /** A complete sentence the UI can show as it is (DESIGN.md §9). */
  error: string;
}

/* ── Ticket tools (Jira, Linear, GitHub Issues, Asana, ClickUp, Trello, Shortcut) ──────────────────────────────────
 *
 * Front end only for now: the Connectors modal keeps a tool's connection in this browser (connect-accounts/tools.ts),
 * shaped the way the backend will hand it over. The endpoints it stands in for:
 *
 *   POST   /api/connections/tools/{tool}/start    → SignInStartResponse: the tool's own approval page (oauth tools)
 *   POST   /api/connections/tools/{tool}          { token } → ToolConnection (token tools: Shortcut)
 *   GET    /api/connections/tools/{tool}/places   → { site, places: ToolPlace[] } (what it can read)
 *   PUT    /api/connections/tools/{tool}          ToolChoices → ToolConnection
 *   POST   /api/connections/tools/{tool}/sync     → ToolSyncResult
 *   DELETE /api/connections/tools/{tool}
 *
 * Today only the approval page exists on the server, as a stand-in: /api/connections/tools/{tool}/mock-sign-in.
 */

/**
 * How a ticket tool connects: its own approval page in a window ("oauth": Jira, Linear, Asana, ClickUp, Trello), an API
 * token pasted into CraftHQ ("token": Shortcut has no sign-in for other apps), or through the GitHub connection that's
 * already there ("github": GitHub Issues).
 */
export type ToolAuth = "oauth" | "token" | "github";

/** Somewhere in a tool CraftHQ can read tickets from: a Jira project, a Linear team, a repository, a Trello board… */
export interface ToolPlace {
  id: string;
  /** The tool's own short key, when it has one ("WEP"). */
  key?: string;
  name: string;
  /** Open tickets there right now. */
  open: number;
}

/**
 * How tickets reach CraftHQ: only when someone imports one (New story › Import), or every new ticket that gets the
 * tool's label (or tag), which comes in as a story in Planning by itself.
 */
export type ToolIntake = "import" | "label";

/** What a person chooses after signing in, and can change later. */
export interface ToolChoices {
  /** The places it reads, by ToolPlace id. At least one. */
  places: string[];
  intake: ToolIntake;
  /** Write back: move the ticket when its story moves, by the status match in Project settings › Issue tracker. */
  moveTickets: boolean;
  /** Write back: add the story's pull request link to the ticket once there is one. */
  linkPullRequest: boolean;
}

/** A connected ticket tool. */
export interface ToolConnection extends ToolChoices {
  tool: string;
  /** Who it's signed in as: "josh@wepop.app"; "•••• 9fA2" for a token; the GitHub account for GitHub Issues. */
  account: string;
  /** The tool's site or workspace, when it has them ("wepop.atlassian.net", "WePop"). */
  site?: string;
  /** The last sync, epoch ms. */
  syncedAt?: number;
}

/** What a sync found. */
export interface ToolSyncResult {
  /** Open tickets in the places it reads. */
  open: number;
  /** Of those, how many are stories here already. */
  linked: number;
}

/** The channel the stand-in approval page tells the modal on, when someone allows or cancels. */
export const TOOL_CHANNEL = "crafthq-tool-connections";

/** What the approval page sends on TOOL_CHANNEL. */
export interface ToolBroadcast {
  tool: string;
  outcome: "connected" | "cancelled";
  /** The site or workspace picked on the tool's page, when it asks for one. */
  site?: string;
}
