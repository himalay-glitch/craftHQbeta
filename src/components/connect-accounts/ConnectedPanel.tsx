import { useEffect, useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, CircleExclamationPoint, LoaderCircle, TriangleExclamationPoint } from "lucide-react";
import type { Connection, RepositoriesResponse } from "@/types/connections";
import { BotAvatar } from "@/components/ask/BotAvatar";
import { TEAM, TEAM_ORDER } from "@/components/ask/team";
import { levelLabel, useSettings } from "@/components/settings/store";
import { ConnectionError, disconnectService, fetchRepositories } from "./api";
import { Button, buttonClasses } from "./Button";

// What a connected GitHub or Claude card opens into (DESIGN.md §6.6: Connected → Manage, Disconnect): what the
// connection now lets CraftHQ do, checked rather than promised, then Disconnect behind a confirm that names the
// consequence. It opens by itself right after connecting, and again whenever the card is clicked. The confirm is a
// step inside the card, not a second dialog (DESIGN.md §7.9: never stack modals).

interface PanelProps {
  connection: Connection;
  /** The connection as it stands after a disconnect, for the modal to show. */
  onChange: (connection: Connection) => void;
  onBusyChange: (busy: boolean) => void;
}

const LINK = "font-medium text-primary-strong underline decoration-primary-strong/30 underline-offset-2 hover:decoration-current";

export function ConnectedPanel(props: PanelProps) {
  return props.connection.service === "github" ? <GitHubPanel {...props} /> : <ClaudePanel {...props} />;
}

/* ── GitHub: where the Developer can work ─────────────────────────────────────────────────────────────────────── */

type Check = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; found: RepositoriesResponse };

function GitHubPanel({ connection, onChange, onBusyChange }: PanelProps) {
  const [check, setCheck] = useState<Check>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const project = useSettings().projects[0];
  const headingId = useId();

  useEffect(() => {
    const controller = new AbortController();
    fetchRepositories(controller.signal)
      .then((found) => setCheck({ state: "ready", found }))
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setCheck({ state: "error", message: caught instanceof ConnectionError ? caught.message : "Couldn't check your repositories." });
      });
    return () => controller.abort();
  }, [attempt, connection.via, connection.tokenLast4]);

  const again = () => {
    setCheck({ state: "loading" });
    setAttempt((n) => n + 1);
  };

  return (
    <Disconnectable
      connection={connection}
      onChange={onChange}
      onBusyChange={onBusyChange}
      consequence="The Developer can't push branches or open pull requests until you connect it again. Pull requests already open stay on GitHub."
      actions={
        <>
          <Button onClick={again} disabled={check.state === "loading"}>
            Check again
          </Button>
          <a href="/settings?tab=github" className={buttonClasses("ghost")}>
            GitHub settings
          </a>
        </>
      }
    >
      <section aria-labelledby={headingId} aria-busy={check.state === "loading" || undefined}>
        <h4 id={headingId} className="text-sm font-medium">
          Where the Developer can work
        </h4>
        {check.state === "loading" ? (
          <p aria-live="polite" className="mt-2 flex h-6 items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle size={16} strokeWidth={1.75} aria-hidden className="animate-spin motion-reduce:animate-none" />
            Checking each repository…
          </p>
        ) : check.state === "error" ? (
          <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm text-danger-ink">
            <CircleExclamationPoint size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 flex-none" />
            {check.message}
          </p>
        ) : (
          <Reveal>
            <ul className="mt-1.5 flex list-none flex-col">
              {check.found.repositories.map((repo) => {
                const ok = repo.push && repo.pullRequest;
                return (
                  <li key={repo.name} className="flex flex-wrap items-start gap-x-3 gap-y-0.5 py-1.5">
                    <span className="flex h-5 flex-none items-center">
                      {ok ? (
                        <Check size={14} strokeWidth={2} aria-hidden className="text-success-ink" />
                      ) : (
                        <TriangleExclamationPoint size={14} strokeWidth={2} aria-hidden className="text-warning-ink" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 basis-40 font-mono text-xs leading-5">{repo.name}</span>
                    <span className={`basis-full pl-6.5 text-xs text-pretty sm:basis-auto sm:pl-0 ${ok ? "text-muted-foreground" : "text-warning-ink"}`}>
                      {ok ? "Push a branch · Open a pull request" : repo.reason}
                    </span>
                  </li>
                );
              })}
              {check.found.more ? <li className="py-1.5 pl-6.5 text-xs text-muted-foreground">and {check.found.more} more your token reaches</li> : null}
            </ul>
          </Reveal>
        )}
      </section>
      <p className="text-sm text-pretty text-muted-foreground">
        The Developer pushes its own branch and opens the pull request as you. It never merges: reviewing and merging stay with
        you.
      </p>
      {project ? (
        <p className="text-xs text-pretty text-muted-foreground">
          {`In ${project.name}: ${levelLabel(project.githubLevel)}, chosen by a project admin. `}
          <a href={`/settings?tab=github-access&project=${encodeURIComponent(project.id)}`} className={LINK}>
            See levels
          </a>
        </p>
      ) : null}
    </Disconnectable>
  );
}

/* ── Claude: what runs the agents ────────────────────────────────────────────────────────────────────────────── */

function ClaudePanel({ connection, onChange, onBusyChange }: PanelProps) {
  const reduce = useReducedMotion();
  const headingId = useId();

  return (
    <Disconnectable
      connection={connection}
      onChange={onChange}
      onBusyChange={onBusyChange}
      consequence="The agents stop: your stories wait with nobody to work on them until you connect it again."
      actions={
        <a href="/settings?tab=claude" className={buttonClasses("secondary")}>
          Claude settings
        </a>
      }
    >
      <section aria-labelledby={headingId}>
        <h4 id={headingId} className="text-sm font-medium">
          The agents run on this account
        </h4>
        {/* The account is on the card's line already; this says what it pays with, as Settings › Claude does. */}
        <p className="text-xs text-muted-foreground">{`Claude subscription${connection.plan ? ` · ${connection.plan} plan` : ""}`}</p>
        {/* Each agent comes in ready, one after the other: the account they'll all work through. */}
        <ul className="mt-3 flex list-none flex-wrap gap-x-2 gap-y-3">
          {TEAM_ORDER.map((id, i) => (
            <motion.li
              key={id}
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.24, delay: 0.08 * i, ease: [0.2, 0, 0, 1] } }}
              className="flex w-21 flex-col items-center gap-1 text-center"
            >
              <BotAvatar id={id} size={32} />
              <span className="text-xs font-medium text-foreground">{TEAM[id].name}</span>
              <span className="inline-flex items-center gap-1 text-xs text-success-ink">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
                Ready
              </span>
            </motion.li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-pretty text-muted-foreground">
        Every story&apos;s work runs on this account&apos;s subscription. Nothing is shared with anyone else.
      </p>
    </Disconnectable>
  );
}

/* ── Shared: the panel's actions, and Disconnect with its confirm ───────────────────────────────────────────── */

const NAMES = { github: "GitHub", claude: "Claude" } as const;

function Disconnectable({
  connection,
  onChange,
  onBusyChange,
  consequence,
  actions,
  children,
}: PanelProps & { consequence: string; actions: React.ReactNode; children: React.ReactNode }) {
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = NAMES[connection.service];
  const titleId = useId();

  async function disconnect() {
    setLeaving(true);
    setError(null);
    onBusyChange(true);
    try {
      onChange(await disconnectService(connection.service));
    } catch (caught) {
      setError(caught instanceof ConnectionError ? caught.message : `${name} didn't disconnect. Try again.`);
      setLeaving(false);
    } finally {
      onBusyChange(false);
    }
  }

  if (confirming) {
    return (
      <div role="group" aria-labelledby={titleId} className="flex flex-col gap-1">
        <p id={titleId} className="text-sm font-medium">{`Disconnect ${name}?`}</p>
        <p className="text-sm text-pretty text-muted-foreground">{consequence}</p>
        {error ? (
          <p role="alert" className="mt-1 flex items-start gap-1.5 text-sm text-danger-ink">
            <CircleExclamationPoint size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 flex-none" />
            {error}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="danger" onClick={() => void disconnect()} disabled={leaving} aria-busy={leaving || undefined}>
            {leaving ? <LoaderCircle size={16} strokeWidth={1.75} aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}
            Disconnect
          </Button>
          {/* Focus starts on the safe choice (DESIGN.md §7.9: Cancel in a confirmation). */}
          <Button variant="ghost" autoFocus onClick={() => setConfirming(false)} disabled={leaving}>
            Keep it connected
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {children}
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <Button variant="ghost" onClick={() => setConfirming(true)} className="text-danger-ink sm:ml-auto">
          Disconnect
        </Button>
      </div>
    </div>
  );
}

/** Fades in what a check found, so the result doesn't pop in over the loading line. */
function Reveal({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.24, ease: [0.2, 0, 0, 1] } }}>
      {children}
    </motion.div>
  );
}
