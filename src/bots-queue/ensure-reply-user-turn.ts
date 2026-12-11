import pushUserTurn from "@/src/harness/text/push-user-turn";
import type { HarnessMessage } from "@/src/harness/types";

type Params = {
    turns: HarnessMessage[];
    /**
     * User asked to rerun/retry a reply (`retry_of`), which can leave the
     * conversation ending on the bot's own previous message.
     */
    is_retry?: boolean;
    /**
     * Reply was queued to work the active plan's current step.
     */
    on_plan_step?: boolean;
};

/**
 * Ensures a reply transcript never ends with an `assistant` turn (or starts
 * empty) before calling the model. Providers such as Google Gemini reject
 * requests ending on a model turn with `INVALID_ARGUMENT`; that happens on
 * reruns of a completed reply, retries of a model-written stop summary,
 * plan-step continuations, or follow-ups where a user message landed before
 * an in-flight reply finished.
 */
export default function ensureReplyUserTurn({
    turns,
    is_retry = false,
    on_plan_step = false,
}: Params): HarnessMessage[] {
    const next = [...turns];
    const last = next[next.length - 1];

    if (next.length && last?.role != "assistant") {
        return next;
    }

    const prompt = on_plan_step
        ? "Continue with the active plan's current step."
        : is_retry
          ? "Please answer again."
          : "Please respond to the user's unanswered message above.";

    pushUserTurn({ transcript: next, content: prompt });

    return next;
}
