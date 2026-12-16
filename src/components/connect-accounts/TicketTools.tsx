import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, CircleExclamationPoint, LoaderCircle } from "lucide-react";
import {
  TOOL_CHANNEL,
  type Connection,
  type ToolBroadcast,
  type ToolChoices,
  type ToolConnection,
  type ToolPlace,
  type ToolSyncResult,
} from "@/types/connections";
import { useCreatedStories } from "@/components/stories/created";
import { storyOf, TOOLS, useConnectedTools, type TicketTool } from "@/components/stories/imports";
import { ToolLogo } from "@/components/stories/ImportFrom";
import { Collapse, SmoothHeight } from "@/components/stories/Collapse";
import { useMinute } from "@/components/stories/minute";
import { ConnectionError } from "./api";
import { Button } from "./Button";
import { BODY, CardState, cardClasses, FaceText, faceButton, type CardStatus } from "./Card";
import { doesFor, INTAKE_LABEL, SHORTCUT_TOKEN_HELP, TOOL_FLOWS, type ToolFlow } from "./tool-flows";
import {
  bringIn,
  checkToken,
  connectionOf,
  firstChoices,
  loadPlaces,
  removeConnection,
  saveConnection,
  signInUrl,
  syncTool,
  useToolConnections,
} from "./tools";

/**
 * The tools a story can come from (Jira, Linear, GitHub Issues…): the same list and the same connections as New story ›
 * Import and Settings › Issue tracker. Optional: the agents work without them. Each card walks the whole connection in
 * place (Shubham, 14 Dec: "do the actual process"): sign in the way that tool lets other apps in, choose what CraftHQ
 * reads, how tickets come in and what goes back, then a first sync that can bring tickets in as stories. Connected, a
 * card opens to Manage: what it reads, Sync now, Change, Disconnect. Front end only (connect-accounts/tools.ts): the
 * approval page is a stand-in and the tickets are samples.
 */
export function TicketTools({
  github,
  onBusyChange,
  onNeedGitHub,
}: {
  /** The GitHub connection, which GitHub Issues reads through. */
  github: Connection | undefined;
  onBusyChange: (busy: boolean) => void;
  /** GitHub Issues was picked before GitHub is connected: take the person to the GitHub card. */
  onNeedGitHub: () => void;
}) {
  const connected = useConnectedTools();
  const saved = useToolConnections();
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-baseline gap-1.5">
        <h3 id={headingId} className="text-sm font-medium">
          Import tickets from
        </h3>
        <span className="text-xs text-muted-foreground">Optional</span>
      </div>
      <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
        Tickets come in as stories, linked back to them. CraftHQ changes a ticket only if you turn that on.
      </p>
      <ul className="mt-2 grid list-none grid-cols-1 gap-2 sm:grid-cols-2">
        {TOOLS.map((tool) => (
          <ToolCard
            key={tool.id}
            tool={tool}
            flow={TOOL_FLOWS[tool.id]}
            connection={connectionOf(saved, tool.id, connected)}
            github={github}
            onBusyChange={onBusyChange}
            onNeedGitHub={onNeedGitHub}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * closed · signin (the tool's window is open) · token (paste an API token) · github (GitHub isn't connected yet) ·
 * places (choose what it reads) · syncing · results (what the sync found, bring some in) · manage · disconnect (confirm).
 */
type Step = "closed" | "signin" | "token" | "github" | "places" | "syncing" | "results" | "manage" | "disconnect";

const STEP_MS = 550;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const FIELD =
  "h-8 min-w-0 flex-1 basis-48 rounded-lg border-0 bg-field px-3 font-mono text-sm text-foreground " +
  "placeholder:font-sans placeholder:text-muted-foreground transition duration-(--duration-fast) hover:bg-field-hover " +
  "focus:bg-card focus:shadow-focus focus:outline-none pointer-coarse:h-11 pointer-coarse:text-base";
const LINK = "font-medium text-primary-strong underline decoration-primary-strong/30 underline-offset-2 hover:decoration-current";
const BOX = "size-4 flex-none cursor-pointer accent-primary";
/** A group of choices with no box of its own: the card is the box. */
const FIELDSET = "m-0 min-w-0 border-0 p-0";

/** "WEP", "WEP and OPS", "WEP, OPS and MKT". */
function andList(items: string[]) {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** How long ago, in the short form (DESIGN.md §9.2). */
function ago(ms: number) {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / (60 * 24))}d ago`;
}

function ToolCard({
  tool,
  flow,
  connection,
  github,
  onBusyChange,
  onNeedGitHub,
}: {
  tool: TicketTool;
  flow: ToolFlow;
  connection: ToolConnection | null;
  github: Connection | undefined;
  onBusyChange: (busy: boolean) => void;
  onNeedGitHub: () => void;
}) {
  const created = useCreatedStories();
  const { now } = useMinute();
  const [step, setStep] = useState<Step>("closed");
  /** Who it signed in as, from sign-in until the choices are saved: a first connection, not a change. */
  const [signedIn, setSignedIn] = useState<{ account: string; site?: string } | null>(null);
  const [choices, setChoices] = useState<ToolChoices>(() => firstChoices(tool.id));
  const [places, setPlaces] = useState<ToolPlace[] | null>(null);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [checking, setChecking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [first, setFirst] = useState(false);
  const [result, setResult] = useState<ToolSyncResult | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [added, setAdded] = useState<number[]>([]);
  const [leaving, setLeaving] = useState(false);
  const windowRef = useRef<Window | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLButtonElement>(null);
  const alive = useRef(true);
  const bodyId = useId();
  const fieldId = useId();
  const errorId = useId();

  const connected = connection !== null;
  /** GitHub Issues reads through GitHub: with GitHub gone, it can't. */
  const needsGitHub = flow.auth === "github" && github?.status !== "connected";
  const busy = step === "signin" || step === "syncing" || checking || leaving;
  const expanded = step !== "closed" || error !== null;
  // While a card is partway through, a click on the scrim doesn't close the modal (DESIGN.md §6.6).
  const holding = step !== "closed" && step !== "manage";

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!holding) return;
    onBusyChange(true);
    return () => onBusyChange(false);
  }, [holding, onBusyChange]);

  // Each step starts where its first thing to do is (the newest step only: the last one may still be fading out).
  useEffect(() => {
    if (step === "closed") return;
    const frame = requestAnimationFrame(() => bodyRef.current?.querySelector<HTMLElement>(`[data-step="${step}"] [data-autofocus]`)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [step]);

  // The tool's approval page says Allow or Cancel over TOOL_CHANNEL; a window closed without either is a Cancel.
  const onAllowed = useEffectEvent((site?: string) => choose({ account: flow.account ?? "", site: site ?? flow.sites?.names[0] }));
  const onStopped = useEffectEvent((message: string) => {
    setError(message);
    setStep("closed");
  });
  useEffect(() => {
    if (step !== "signin") return;
    let settled = false;
    const channel = new BroadcastChannel(TOOL_CHANNEL);
    channel.onmessage = (event: MessageEvent<ToolBroadcast>) => {
      const message = event.data;
      if (settled || !message || message.tool !== tool.id) return;
      settled = true;
      windowRef.current = null;
      if (message.outcome === "connected") onAllowed(message.site);
      else onStopped(`${tool.name} isn't connected: Cancel was chosen on its page.`);
    };
    let grace: number | undefined;
    const watch = window.setInterval(() => {
      if (settled || !windowRef.current?.closed) return;
      window.clearInterval(watch);
      // The page sends its answer just before it closes: give it a moment to arrive.
      grace = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        onStopped(`${tool.name} isn't connected: its window closed before Allow.`);
      }, 400);
    }, 600);
    return () => {
      channel.close();
      window.clearInterval(watch);
      window.clearTimeout(grace);
    };
  }, [step, tool.id, tool.name]);

  // ---- Steps ----

  function begin() {
    setError(null);
    if (flow.auth === "oauth") {
      // Opened during the click: a window opened later is blocked as a popup.
      windowRef.current = window.open(signInUrl(tool.id), `crafthq-${tool.id}`, "popup=yes,width=520,height=680");
      setStep("signin");
    } else if (flow.auth === "token") {
      setToken("");
      setStep("token");
    } else if (github?.status === "connected") {
      choose({ account: github.account ?? "GitHub" });
    } else {
      setStep("github");
    }
  }

  /** Signed in (or editing, with no identity): load what it can read, and choose. */
  function choose(identity: { account: string; site?: string } | null, from?: ToolChoices) {
    setSignedIn(identity);
    setChoices(from ?? firstChoices(tool.id));
    setError(null);
    setPlaces(null);
    setSlow(false);
    setStep("places");
    // Skeletons only if it takes longer than 300 ms (DESIGN.md §6.8).
    const timer = window.setTimeout(() => alive.current && setSlow(true), 300);
    void loadPlaces(tool.id).then((list) => {
      window.clearTimeout(timer);
      if (alive.current) setPlaces(list);
    });
  }

  /** Back to the folded card, and the focus with it (unless it's going somewhere else: the GitHub card). */
  function stop(refocus = true) {
    windowRef.current?.close();
    windowRef.current = null;
    setStep("closed");
    setError(null);
    setSignedIn(null);
    setResult(null);
    if (refocus) requestAnimationFrame(() => faceRef.current?.focus());
  }

  async function submitToken(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const pasted = token.trim();
    if (!pasted) return setError(`Paste the API token from ${tool.name}.`);
    setChecking(true);
    setError(null);
    try {
      const kept = await checkToken(pasted);
      if (!alive.current) return;
      setToken("");
      choose({ account: kept });
    } catch (caught) {
      if (alive.current) setError(caught instanceof ConnectionError ? caught.message : `${tool.name} didn't accept that token. Try again.`);
    } finally {
      if (alive.current) setChecking(false);
    }
  }

  function submitChoices(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choices.places.length) return setError(`Pick at least one ${flow.place.one}.`);
    const next: ToolConnection = {
      tool: tool.id,
      account: signedIn?.account ?? connection?.account ?? "",
      site: signedIn ? signedIn.site : connection?.site,
      ...choices,
      syncedAt: connection?.syncedAt,
    };
    saveConnection(next);
    setFirst(!connected);
    setSignedIn(null);
    void sync(next);
  }

  async function sync(with_: ToolConnection) {
    setError(null);
    setProgress(0);
    setResult(null);
    setPicked([]);
    setAdded([]);
    setStep("syncing");
    for (const n of [1, 2]) {
      await wait(STEP_MS);
      if (!alive.current) return;
      setProgress(n);
    }
    const found = await syncTool(tool, with_);
    await wait(STEP_MS);
    if (!alive.current) return;
    setProgress(3);
    setResult(found);
    setStep("results");
  }

  function add() {
    const tickets = tool.tickets.filter((t) => picked.includes(t.key));
    if (!tickets.length) return;
    // Made here, not inside the state update: React may run an update twice, and it runs while rendering.
    const ids = bringIn(tool, tickets);
    setAdded((a) => [...a, ...ids]);
    setPicked([]);
  }

  async function disconnect() {
    setLeaving(true);
    await removeConnection(tool.id);
    if (!alive.current) return;
    setLeaving(false);
    stop();
  }

  function onFace() {
    if (busy) return;
    if (connected) {
      // Open to Manage; a second click folds whatever step it's on (Cancel, in effect).
      setError(null);
      setStep(step === "closed" ? "manage" : "closed");
      return;
    }
    if (step === "closed") begin();
    else stop();
  }

  // ---- The card's top line ----

  const placeIds = connection?.places ?? [];
  const chosen = flow.places.filter((p) => placeIds.includes(p.id));
  const short = andList(chosen.map((p) => p.key ?? p.name));
  const synced = connection?.syncedAt && now ? ago(Math.max(0, now - connection.syncedAt)) : null;
  const labelled = flow.label === "tag" ? "tagged" : "labelled";

  let status: CardStatus;
  if (busy) status = "busy";
  else if (connected) status = needsGitHub ? "attention" : "connected";
  else if (step === "closed") status = "connect";
  else status = "none";

  let sub: string;
  if (connected) sub = needsGitHub ? "Connect GitHub to keep it reading" : synced ? `${short} · synced ${synced}` : short;
  else sub = flow.brings;

  // ---- What the card opens into ----

  let body: ReactNode = null;
  if (step === "signin") {
    body = (
      <>
        <p className="text-sm text-pretty text-muted-foreground">{`Approve CraftHQ in the ${tool.name} window that opened.`}</p>
        <Does tool={tool} />
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button variant="ghost" data-autofocus onClick={() => stop()}>
            Cancel
          </Button>
          <p className="text-sm text-muted-foreground">
            {"No window? "}
            <a href={signInUrl(tool.id)} target="_blank" rel="noopener" className={LINK}>
              {`Open ${tool.name}`}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </>
    );
  } else if (step === "token") {
    body = (
      <form onSubmit={(e) => void submitToken(e)} noValidate className="flex flex-col gap-1.5">
        <Does tool={tool} />
        <label htmlFor={fieldId} className="mt-2 text-sm font-medium">
          {`API token from ${tool.name}`}
        </label>
        <p className="text-sm text-pretty text-muted-foreground">
          {`${tool.name} has no sign-in for other apps. In ${tool.name}, open Settings › Your account › API tokens, make one, and paste it here. `}
          <a href={SHORTCUT_TOKEN_HELP} target="_blank" rel="noopener noreferrer" className={LINK}>
            How to make one
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            id={fieldId}
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            readOnly={checking}
            data-autofocus
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste the token"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={FIELD}
          />
          <Button type="submit" variant="primary" disabled={checking} aria-busy={checking || undefined}>
            {checking ? <Spinner /> : null}
            Connect
          </Button>
          <Button variant="ghost" onClick={() => stop()}>
            Cancel
          </Button>
        </div>
        {error ? <ErrorLine id={errorId} message={error} /> : null}
        <p className="text-xs text-muted-foreground">CraftHQ shows only its last four characters after you save it.</p>
      </form>
    );
  } else if (step === "github") {
    body = (
      <>
        <p className="text-sm text-pretty text-muted-foreground">
          {`${tool.name} reads through your GitHub connection, so there's nothing else to sign in to. Connect GitHub first, then come back here.`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="primary"
            data-autofocus
            onClick={() => {
              stop(false);
              onNeedGitHub();
            }}
          >
            Go to GitHub
          </Button>
          <Button variant="ghost" onClick={() => stop()}>
            Cancel
          </Button>
        </div>
      </>
    );
  } else if (step === "places") {
    const where = signedIn ?? connection;
    const site = signedIn ? signedIn.site : connection?.site;
    const whereLine =
      flow.auth === "github"
        ? `Through GitHub, as ${where?.account ?? "you"}`
        : flow.auth === "token"
          ? `With the API token ${where?.account ?? ""}`
          : `${site ? `On ${site} · ` : ""}signed in as ${where?.account ?? ""}`;
    const toggle = (id: string) =>
      setChoices((c) => ({ ...c, places: c.places.includes(id) ? c.places.filter((p) => p !== id) : [...c.places, id] }));
    body = (
      <form onSubmit={submitChoices} noValidate className="flex flex-col gap-5">
        <fieldset aria-describedby={error ? errorId : undefined} className={FIELDSET}>
          <legend className="p-0 text-sm font-medium">{`Which ${flow.place.many} should CraftHQ read?`}</legend>
          <p className="text-xs text-muted-foreground">{whereLine}</p>
          {places ? (
            <ul className="mt-2 flex list-none flex-col gap-0.5">
              {places.map((p, i) => (
                <li key={p.id}>
                  <label className="-mx-2 flex h-9 cursor-pointer items-center gap-3 rounded-lg px-2 transition-colors duration-(--duration-instant) hover:bg-hover pointer-coarse:h-11">
                    <input
                      type="checkbox"
                      checked={choices.places.includes(p.id)}
                      onChange={() => {
                        toggle(p.id);
                        setError(null);
                      }}
                      data-autofocus={i === 0 || undefined}
                      className={BOX}
                    />
                    {p.key ? <span className="w-9 flex-none font-mono text-xs text-muted-foreground">{p.key}</span> : null}
                    <span className={`min-w-0 flex-1 truncate text-sm ${flow.auth === "github" ? "font-mono text-xs" : ""}`}>{p.name}</span>
                    <span className="flex-none text-xs text-muted-foreground">{p.open} open</span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <ul aria-hidden="true" className={`mt-2 flex list-none flex-col gap-1.5 ${slow ? "" : "invisible"}`}>
              <li className="h-7 animate-pulse rounded-md bg-field motion-reduce:animate-none" />
              <li className="h-7 animate-pulse rounded-md bg-field motion-reduce:animate-none" />
            </ul>
          )}
          {error ? <ErrorLine id={errorId} message={error} className="mt-1" /> : null}
        </fieldset>

        <fieldset className={`${FIELDSET} flex flex-col gap-2`}>
          <legend className="mb-1 p-0 text-sm font-medium">How tickets come in</legend>
          <Choice
            type="radio"
            name={`${tool.id}-intake`}
            checked={choices.intake === "import"}
            onChange={() => setChoices((c) => ({ ...c, intake: "import" }))}
            title="When someone imports one"
            hint="New story › Import finds them. Nothing comes in by itself."
          />
          <Choice
            type="radio"
            name={`${tool.id}-intake`}
            checked={choices.intake === "label"}
            onChange={() => setChoices((c) => ({ ...c, intake: "label" }))}
            title={
              <>
                {`Every new ticket ${labelled} `}
                <code className="rounded-sm bg-field px-1 font-mono text-xs">{INTAKE_LABEL}</code>
              </>
            }
            hint="It comes in by itself as a story in Planning, yours to read first."
          />
        </fieldset>

        <fieldset className={`${FIELDSET} flex flex-col gap-2`}>
          <legend className="mb-1 p-0 text-sm font-medium">{`Back in ${tool.name}`}</legend>
          <Choice
            type="checkbox"
            checked={choices.moveTickets}
            onChange={() => setChoices((c) => ({ ...c, moveTickets: !c.moveTickets }))}
            title="Move the ticket when its story moves"
            hint={
              <>
                {"By the status match in "}
                <a href="/settings?tab=project-tracker" className={LINK}>
                  Project settings › Issue tracker
                </a>
                .
              </>
            }
          />
          <Choice
            type="checkbox"
            checked={choices.linkPullRequest}
            onChange={() => setChoices((c) => ({ ...c, linkPullRequest: !c.linkPullRequest }))}
            title="Add the pull request link to the ticket"
            hint="Once the story has one."
          />
          {!choices.moveTickets && !choices.linkPullRequest ? (
            <p className="text-xs text-pretty text-muted-foreground">With both off, CraftHQ only reads: it never changes your tickets.</p>
          ) : null}
        </fieldset>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" disabled={!places}>
            Save and sync
          </Button>
          <Button variant="ghost" onClick={() => (connected ? setStep("manage") : stop())}>
            Cancel
          </Button>
        </div>
      </form>
    );
  } else if (step === "syncing") {
    const lines = [`Reading ${short}`, "Finding the open tickets", "Matching them with the stories here"];
    body = (
      <ol aria-live="polite" className="flex list-none flex-col gap-1">
        {lines.map((line, i) => (
          <li key={line} className="flex h-6 items-center gap-2 text-sm">
            <span className="flex size-4 flex-none items-center justify-center">
              {progress > i ? (
                <Check size={14} strokeWidth={2} aria-hidden className="text-success-ink" />
              ) : progress === i ? (
                <Spinner />
              ) : (
                <span aria-hidden="true" className="size-1.5 rounded-full bg-field-hover" />
              )}
            </span>
            <span className={progress >= i ? "text-foreground" : "text-muted-foreground"}>{line}</span>
          </li>
        ))}
      </ol>
    );
  } else if (step === "results" && result) {
    const fresh = added.filter((id) => created.some((s) => s.id === id));
    const refs = andList(fresh.map((id) => `hq-${id}`));
    body = (
      <div className="flex flex-col gap-3">
        <div>
          <p data-autofocus tabIndex={-1} className="text-sm font-medium outline-none">
            {`${first ? "Connected. " : ""}${result.open} open tickets in ${short}.`}
          </p>
          <p className="text-xs text-pretty text-muted-foreground">
            {result.linked ? `${result.linked} ${result.linked === 1 ? "is" : "are"} already a story here.` : "None is a story here yet."}
            {connection?.intake === "label" ? ` From now on, a new ticket ${labelled} ${INTAKE_LABEL} comes in by itself.` : ""}
          </p>
        </div>
        <div>
          <p className="text-sm font-medium">Bring some in now</p>
          <ul className="mt-1 flex list-none flex-col gap-0.5">
            {tool.tickets.map((t) => {
              const story = storyOf(tool, t, created);
              const meta = (
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">
                    <span className="font-mono">{t.key}</span>
                    {` · ${t.kind} · ${t.status}`}
                  </span>
                  <span className="block truncate text-sm text-foreground">{t.title}</span>
                </span>
              );
              return (
                <li key={t.key}>
                  {story ? (
                    <div className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5">
                      <span className="size-4 flex-none" />
                      {meta}
                      <a href={`/stories/hq-${story}`} className={`flex-none text-xs ${LINK}`}>
                        {fresh.includes(story) ? `Added as hq-${story}` : `Already hq-${story}`}
                      </a>
                    </div>
                  ) : (
                    <label className="-mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors duration-(--duration-instant) hover:bg-hover">
                      <input
                        type="checkbox"
                        checked={picked.includes(t.key)}
                        onChange={() => setPicked((p) => (p.includes(t.key) ? p.filter((k) => k !== t.key) : [...p, t.key]))}
                        className={BOX}
                      />
                      {meta}
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        {fresh.length ? (
          <p aria-live="polite" className="flex items-start gap-1.5 text-sm text-pretty">
            <Check size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 flex-none text-success-ink" />
            <span>
              {`${refs} ${fresh.length === 1 ? "is" : "are"} in Planning, yours. The agent reads ${fresh.length === 1 ? "it" : "each one"} first and writes a plan. `}
              <a href="/stories" className={LINK}>
                Open Stories
              </a>
            </span>
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={add} disabled={!picked.length}>
            {picked.length ? `Add ${picked.length} as ${picked.length === 1 ? "a story" : "stories"}` : "Add as stories"}
          </Button>
          <Button variant="ghost" onClick={() => stop()}>
            {fresh.length ? "Done" : "Not now"}
          </Button>
        </div>
      </div>
    );
  } else if ((step === "manage" || step === "disconnect") && connection) {
    const account =
      flow.auth === "github" ? `Your GitHub connection${github?.account ? ` (${github.account})` : ""}` : connection.account;
    const writes = [connection.moveTickets && "Moves the ticket", connection.linkPullRequest && "Adds the pull request link"].filter(
      (x): x is string => Boolean(x),
    );
    body =
      step === "disconnect" ? (
        <div role="group" aria-labelledby={`${bodyId}-confirm`} className="flex flex-col gap-1">
          <p id={`${bodyId}-confirm`} className="text-sm font-medium">{`Disconnect ${tool.name}?`}</p>
          <p className="text-sm text-pretty text-muted-foreground">
            {`New tickets stop coming in, and nothing goes back to ${tool.name}. Stories already brought in keep their link to the ticket.`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => void disconnect()} disabled={leaving} aria-busy={leaving || undefined}>
              {leaving ? <Spinner /> : null}
              Disconnect
            </Button>
            {/* Focus starts on the safe choice (DESIGN.md §7.9). */}
            <Button variant="ghost" data-autofocus onClick={() => setStep("manage")} disabled={leaving}>
              Keep it connected
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-y-1.5">
            <Row term={flow.auth === "github" ? "Reads through" : flow.auth === "token" ? "API token" : "Signed in as"}>{account}</Row>
            {connection.site ? <Row term={flow.sites?.noun === "site" ? "Site" : "Workspace"}>{connection.site}</Row> : null}
            <Row term="Reads">{chosen.map((p) => (p.key ? `${p.key} · ${p.name}` : p.name)).join(", ")}</Row>
            <Row term="Tickets come in">
              {connection.intake === "import" ? "When someone imports one" : `By themselves, when ${labelled} ${INTAKE_LABEL}`}
            </Row>
            <Row term={`Back in ${tool.name}`}>{writes.length ? writes.join(" · ") : "Nothing: CraftHQ only reads"}</Row>
            <Row term="Last sync">{synced ?? "Not yet"}</Row>
          </dl>
          {needsGitHub ? (
            <p className="text-sm text-pretty text-warning-ink">{`GitHub isn't connected, so ${tool.name} can't read issues. Connect GitHub above.`}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button data-autofocus onClick={() => void sync(connection)} disabled={needsGitHub}>
              Sync now
            </Button>
            <Button
              onClick={() =>
                choose(null, {
                  places: connection.places,
                  intake: connection.intake,
                  moveTickets: connection.moveTickets,
                  linkPullRequest: connection.linkPullRequest,
                })
              }
            >
              Change
            </Button>
            <Button variant="ghost" onClick={() => setStep("disconnect")} className="text-danger-ink sm:ml-auto">
              Disconnect
            </Button>
          </div>
        </div>
      );
  } else if (error) {
    // It didn't connect: what happened; the card's "Try again" is the way back (never a dead end).
    body = <ErrorLine message={error} />;
  }

  return (
    <li className={cardClasses(expanded)}>
      <button
        ref={faceRef}
        type="button"
        aria-expanded={connected || step !== "closed" ? expanded : undefined}
        aria-controls={expanded ? bodyId : undefined}
        aria-disabled={busy || undefined}
        onClick={onFace}
        className={faceButton(expanded)}
      >
        <ToolLogo tool={tool} />
        <FaceText name={tool.name} sub={sub} />
        <CardState
          status={status}
          label={error ? "Try again" : "Connect"}
          external={flow.auth === "oauth"}
          busyLabel={step === "syncing" ? "Syncing…" : step === "signin" ? "Connecting…" : leaving ? "Disconnecting…" : "Checking…"}
        />
        {!connected && step === "closed" && flow.auth === "oauth" ? <span className="sr-only">{` (opens ${/^[aeiou]/i.test(tool.name) ? "an" : "a"} ${tool.name} window)`}</span> : null}
      </button>
      <Collapse open={expanded}>
        <div id={bodyId} ref={bodyRef} className={BODY}>
          <Swap id={step}>{body}</Swap>
        </div>
      </Collapse>
    </li>
  );
}

/** What CraftHQ will be able to do, before and while connecting (DESIGN.md §6.6: up to three plain lines). */
function Does({ tool }: { tool: TicketTool }) {
  return (
    <div className="mt-2">
      <p className="text-xs font-medium text-muted-foreground">CraftHQ will be able to</p>
      <ul className="mt-1 flex list-none flex-col gap-1">
        {doesFor(tool).map((line) => (
          <li key={line} className="flex items-start gap-2 text-sm text-pretty text-foreground">
            <span className="flex h-5 flex-none items-center">
              <Check size={12} strokeWidth={2} aria-hidden className="text-muted-foreground" />
            </span>
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A radio or checkbox with its words, and a muted line under them (kept outside the label, so a link in it works). */
function Choice({
  type,
  name,
  checked,
  onChange,
  title,
  hint,
}: {
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  onChange: () => void;
  title: ReactNode;
  hint: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-5 flex-none items-center pointer-coarse:h-11">
        <input id={id} type={type} name={name} checked={checked} onChange={onChange} aria-describedby={`${id}-hint`} className={BOX} />
      </span>
      <span className="min-w-0 flex-1">
        <label htmlFor={id} className="block cursor-pointer text-sm text-foreground">
          {title}
        </label>
        <span id={`${id}-hint`} className="block text-xs text-pretty text-muted-foreground">
          {hint}
        </span>
      </span>
    </div>
  );
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-xs leading-5 text-muted-foreground sm:text-sm">{term}</dt>
      <dd className="mb-1.5 text-sm text-pretty text-foreground sm:mb-0">{children}</dd>
    </>
  );
}

/** One step gives way to the next: out quickly, then the new one fades in, while the card's height glides. */
function Swap({ id, children }: { id: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <SmoothHeight className="relative">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={id}
          data-step={id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reduce ? 0.15 : 0.24, delay: reduce ? 0 : 0.1 } }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </SmoothHeight>
  );
}

function Spinner() {
  return <LoaderCircle size={16} strokeWidth={1.75} aria-hidden className="flex-none animate-spin motion-reduce:animate-none" />;
}

function ErrorLine({ id, message, className = "" }: { id?: string; message: string; className?: string }) {
  return (
    <p id={id} role="alert" className={`flex items-start gap-1.5 text-sm text-danger-ink ${className}`}>
      <CircleExclamationPoint size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 flex-none" />
      <span className="text-pretty">{message}</span>
    </p>
  );
}
