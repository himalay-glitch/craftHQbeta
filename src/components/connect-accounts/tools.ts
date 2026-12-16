import { useSyncExternalStore } from "react";
import type { StoryItem } from "@/types/stories";
import type { ToolChoices, ToolConnection, ToolPlace, ToolSyncResult } from "@/types/connections";
import { dashboardData } from "@/pages/dashboard/_sample-data";
import { addCreated, createdStories } from "@/components/stories/created";
import { connectTool, detailOf, disconnectTool, TOOLS, type Ticket, type TicketTool } from "@/components/stories/imports";
import { ConnectionError } from "./api";
import { TOOL_FLOWS } from "./tool-flows";

// A ticket tool's connection, front end only: kept in this browser, in the shape the backend will hand over
// (ToolConnection, src/types/connections.ts, with the endpoints listed there). Which tools are connected stays in
// stories/imports.ts, shared with New story › Import and Settings › Issue tracker; this adds what was chosen for each.
// Every action waits a moment, like the request it stands in for, so the flow reads the same once it's real.

const KEY = "crafthq:ticket-tool-connections";
type Saved = Record<string, ToolConnection>;
const EMPTY: Saved = {};
let cache: { raw: string | null; saved: Saved } | null = null;
const listeners = new Set<() => void>();

function read(): Saved {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    // Blocked storage: nothing saved, until the page closes.
  }
  if (cache && cache.raw === raw) return cache.saved;
  let saved: Saved = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") saved = parsed as Saved;
  } catch {
    // Unreadable: nothing saved.
  }
  cache = { raw, saved };
  return saved;
}

function write(saved: Saved) {
  const raw = JSON.stringify(saved);
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // Kept for this page only.
  }
  cache = { raw, saved };
  listeners.forEach((fn) => fn());
}

export const useToolConnections = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => EMPTY,
  );

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** What a tool starts with right after signing in: its first place, tickets only when imported, nothing written back. */
export function firstChoices(id: string): ToolChoices {
  const first = TOOL_FLOWS[id]?.places[0];
  return { places: first ? [first.id] : [], intake: "import", moveTickets: false, linkPullRequest: false };
}

/**
 * A connected tool's connection. One connected elsewhere (New story › Import, Settings) before this flow existed has
 * nothing saved yet: it reads its first place and writes nothing back, which is what those places promised.
 */
export function connectionOf(saved: Saved, id: string, connectedIds: readonly string[]): ToolConnection | null {
  if (!connectedIds.includes(id)) return null;
  const flow = TOOL_FLOWS[id];
  return saved[id] ?? { tool: id, account: flow?.account ?? "", site: flow?.sites?.names[0], ...firstChoices(id) };
}

/** The tool's own approval page, to open in a window (POST …/start, once it's real). */
export const signInUrl = (id: string) => `/api/connections/tools/${id}/mock-sign-in`;

/** Checks a pasted API token (Shortcut), like the backend will, and returns what's kept of it: "•••• 9fA2". */
export async function checkToken(token: string): Promise<string> {
  await wait(900);
  if (token.length < 20 || /\s/.test(token)) {
    throw new ConnectionError("That doesn't look like a whole API token. Copy it again in Shortcut, then paste it here.");
  }
  return `•••• ${token.slice(-4)}`;
}

/** What the signed-in account can read there (GET …/places). */
export async function loadPlaces(id: string): Promise<ToolPlace[]> {
  await wait(500);
  return TOOL_FLOWS[id]?.places ?? [];
}

/** Saves the choices and marks the tool connected, everywhere it's listed (PUT …). */
export function saveConnection(connection: ToolConnection) {
  write({ ...read(), [connection.tool]: connection });
  connectTool(connection.tool);
}

/** Reads the chosen places again (POST …/sync): how many tickets are open there, and how many are stories already. */
export async function syncTool(tool: TicketTool, connection: ToolConnection): Promise<ToolSyncResult> {
  await wait(300);
  const places = TOOL_FLOWS[tool.id]?.places.filter((p) => connection.places.includes(p.id)) ?? [];
  const created = createdStories();
  const linked = tool.tickets.filter((t) => t.linkedStory || created.some((s) => s.importedFrom?.tool === tool.name && s.importedFrom.key === t.key)).length;
  write({ ...read(), [tool.id]: { ...connection, syncedAt: Date.now() } });
  return { open: places.reduce((n, p) => n + p.open, 0), linked };
}

/** Disconnects it (DELETE …). Stories already brought in keep their link to the ticket. */
export async function removeConnection(id: string) {
  await wait(300);
  const rest = { ...read() };
  delete rest[id];
  write(rest);
  disconnectTool(id);
}

/**
 * The next story number: past the sample's, past any number a sample ticket is linked to (WEP-127 is hq-58), and past
 * the stories made in this browser.
 */
function nextId() {
  const linked = TOOLS.flatMap((t) => t.tickets.map((k) => k.linkedStory ?? 0));
  return Math.max(dashboardData.nextStoryId, ...linked.map((n) => n + 1), ...createdStories().map((s) => s.id + 1));
}

/**
 * Brings tickets in as stories in Planning, yours, each linked back to its ticket: the same story New story › Import
 * makes from one ticket. Returns their numbers, in the same order.
 */
export function bringIn(tool: TicketTool, tickets: Ticket[]): number[] {
  return tickets.map((t) => {
    const id = nextId();
    const story: StoryItem = {
      id,
      title: t.title,
      why: t.why,
      detail: detailOf(t),
      files: t.attachments?.length ? t.attachments : undefined,
      importedFrom: { tool: tool.name, key: t.key },
      status: "new",
      owner: dashboardData.viewer.initials,
      updated: "just now",
      updatedMinutes: 0,
      createdAt: Date.now(),
    };
    addCreated(story);
    return id;
  });
}
