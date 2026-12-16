import type { APIRoute } from "astro";
import { repositoriesOf } from "../_mock-store";
import { errorResponse } from "../_respond";

/**
 * Mock of GET /api/connections/github/repositories: the repositories GitHub lets CraftHQ reach, each checked for what
 * the Developer needs there (push its own branch, open the pull request). The Connectors modal shows it right after
 * GitHub connects, and when the GitHub card is opened. There's no backend yet, so it comes from ../_mock-store.ts.
 */

// Runs on the server for each request rather than being built ahead of time.
export const prerender = false;

/** Long enough for the check to read as a check (DESIGN.md §6.8). */
const CHECK_DELAY_MS = 900;

export const GET = (async ({ params }) => {
  if (params.service !== "github") return errorResponse("Only GitHub has repositories.", 404);
  await new Promise((resolve) => setTimeout(resolve, CHECK_DELAY_MS));
  const found = repositoriesOf();
  if (!found) return errorResponse("Connect GitHub first.", 409);
  return Response.json(found);
}) satisfies APIRoute;
