import type { Story, StoryStatus } from "@/types/dashboard";
import { storyRef } from "./format";
import type { StoryAction } from "./StoryPanel";

/**
 * What a story panel action does (demo): the story's new status and the toast that says so. No status means the
 * story stays as it is (a note on a stuck story doesn't unstick it). Shared by the old dashboard and the PM chat,
 * which both open the same story panel.
 */
export function storyOutcome(story: Story, action: StoryAction): { status?: StoryStatus; message: string } {
  const ref = storyRef(story.id);
  switch (action.type) {
    case "accept":
      return { status: "done", message: `${ref} accepted and moved to Done.` };
    case "approve":
      return { status: "approved", message: `${ref} approved. The agent starts building within a minute.` };
    case "defaults":
      return { status: "approved", message: `Defaults kept for ${ref}, and it’s approved.` };
    case "restart":
      return { status: "in_progress", message: `Restarting ${ref}. It’s back with the agent.` };
    case "plan":
      return { status: "planning", message: `${ref} moved to Planning.` };
    case "answer":
      return { status: "planning", message: `Answer sent. The agent updates the plan for ${ref}.` };
    case "cancel":
      return { status: "cancelled", message: `${ref} cancelled.` };
    case "note":
      if (action.intent === "changes") return { status: "approved", message: `Changes sent. ${ref} is back with the agent.` };
      if (action.intent === "question") return { status: "planning", message: `Question sent. The agent replies on ${ref}.` };
      // Your own answer to the agent's question, from Other: an answer, like picking one of its options.
      if (story.need === "decision") return { status: "planning", message: `Answer sent. The agent updates the plan for ${ref}.` };
      if (story.need === "stuck") return { message: `Note sent on ${ref}.` };
      return { status: "planning", message: `Note sent. The agent picks up ${ref}.` };
  }
}
