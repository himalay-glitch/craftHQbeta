import type { APIRoute } from "astro";
import { TOOL_CHANNEL } from "@/types/connections";
import { TOOLS } from "@/components/stories/imports";
import { doesFor, TOOL_FLOWS } from "@/components/connect-accounts/tool-flows";
import { errorResponse } from "../../_respond";

/**
 * Development stand-in for a ticket tool's own approval page (Atlassian's for Jira, Linear's, Asana's, ClickUp's,
 * Trello's), until CraftHQ is registered with each of them. It opens in the window the Connectors modal opens, asks
 * what the real page asks (the site or workspace, where the tool has one), lists what CraftHQ will be able to do,
 * and tells the modal Allow or Cancel over TOOL_CHANNEL. It deliberately looks like a plain CraftHQ development page,
 * not like any of the tools.
 */

// Runs on the server for each request rather than being built ahead of time.
export const prerender = false;

const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export const GET = (({ params }) => {
  const id = params.tool ?? "";
  const tool = TOOLS.find((t) => t.id === id);
  const flow = TOOL_FLOWS[id];
  if (!tool || !flow || flow.auth !== "oauth") return errorResponse("That tool doesn't sign in with its own page.", 404);

  const sites = flow.sites;
  const sitePicker = !sites
    ? ""
    : sites.several
      ? `<fieldset><legend>Choose the ${sites.noun}s to share</legend>${sites.names
          .map((n, i) => `<label class="row"><input type="checkbox" name="site" value="${esc(n)}"${i === 0 ? " checked" : ""}> ${esc(n)}</label>`)
          .join("")}</fieldset>`
      : `<label class="field">Choose a ${sites.noun}<select id="site">${sites.names
          .map((n) => `<option>${esc(n)}</option>`)
          .join("")}</select></label>`;

  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mock sign-in · ${esc(tool.name)} · CraftHQ development</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #fcfcfc; color: #111112; font: 14px/20px system-ui, sans-serif; }
  main { width: 100%; max-width: 400px; padding: 24px; box-sizing: border-box; }
  .dev { margin: 0 0 4px; font-size: 12px; color: rgb(0 4 9 / 0.59); }
  h1 { margin: 0 0 8px; font-size: 16px; line-height: 24px; }
  h2 { margin: 20px 0 6px; font-size: 14px; }
  p { margin: 0; color: rgb(0 4 9 / 0.59); }
  ul { margin: 0; padding-left: 18px; }
  li { margin: 4px 0; }
  .field { display: grid; gap: 6px; margin-top: 16px; font-weight: 500; }
  select { height: 32px; border-radius: 8px; border: 1px solid rgb(0 0 0 / 0.15); padding: 0 8px; font: inherit; background: #fff; }
  fieldset { margin: 16px 0 0; padding: 0; border: 0; }
  legend { font-weight: 500; margin-bottom: 6px; }
  .row { display: flex; gap: 8px; align-items: center; margin: 4px 0; }
  .buttons { display: flex; justify-content: flex-end; gap: 8px; margin-top: 24px; }
  button { height: 32px; padding: 0 12px; border-radius: 8px; border: 0; font: 500 14px/20px system-ui, sans-serif; cursor: pointer; background: rgb(0 0 0 / 0.05); color: #111112; }
  button.primary { background: #111112; color: #fff; }
  #done { margin-top: 16px; }
</style>
</head>
<body>
<main>
  <p class="dev">Mock sign-in (development only)</p>
  <h1>Connect CraftHQ to ${esc(tool.name)}</h1>
  <p>In the real app, this is ${esc(tool.maker)}'s own page: you sign in there and approve CraftHQ. Nothing here signs you in.</p>
  ${sitePicker}
  <h2>CraftHQ will be able to</h2>
  <ul>${doesFor(tool)
    .map((line) => `<li>${esc(line)}</li>`)
    .join("")}</ul>
  <div class="buttons">
    <button type="button" id="cancel">Cancel</button>
    <button type="button" id="allow" class="primary">Allow</button>
  </div>
  <p id="done" hidden>Done. You can close this window.</p>
</main>
<script>
  const tool = ${JSON.stringify(id)};
  const channel = new BroadcastChannel(${JSON.stringify(TOOL_CHANNEL)});
  function site() {
    const one = document.getElementById("site");
    if (one) return one.value;
    const ticked = [...document.querySelectorAll('input[name="site"]:checked')].map((b) => b.value);
    return ticked.length ? ticked.join(", ") : undefined;
  }
  function send(outcome) {
    channel.postMessage(outcome === "connected" ? { tool, outcome, site: site() } : { tool, outcome });
    document.getElementById("done").hidden = false;
    for (const b of document.querySelectorAll("button")) b.disabled = true;
    setTimeout(() => window.close(), 150);
  }
  document.getElementById("allow").addEventListener("click", () => send("connected"));
  document.getElementById("cancel").addEventListener("click", () => send("cancelled"));
</script>
</body>
</html>
`;
  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}) satisfies APIRoute;
