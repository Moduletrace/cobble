import type { HarnessToolUse } from "@/src/harness/types";

type Params = {
    /**
     * The plan this run sits in, as it stood when the run began: the one it
     * was queued for, or the one open in its conversation.
     */
    plan: { id: number; status: string; current_step: number | null; total_steps: number } | null;
    text: string;
    tool_uses: HarnessToolUse[];
};

/**
 * "Plan #2 finished", "the plan is now complete": the plan itself claimed
 * as over, never one of its steps ("Plan #2 Step 3 complete").
 */
const FinishedClaim =
    /\b(?:the\s+)?plan(?:\s*#\d+)?(?:\s+(?:is|has\s+been|was|marked))?(?:\s+now)?\s+(?:finished|completed?|done)\b/i;

/**
 * Sends back a reply that says the plan is over when the app's record says
 * it isn't. Job 810 wrote "All tasks complete. Plan #2 finished." right
 * after `complete_plan_step` refused it ("Plan #2 is paused"), and the
 * conversation said the plan was done while its card said paused.
 *
 * A run that finished the plan's last step itself has made the claim true.
 * A plan already done is not open, so it never reaches here.
 */
export default function planFinishedClaimNote({ plan, text, tool_uses }: Params) {
    if (!plan || plan.status == "done") return null;

    if (!FinishedClaim.test(text.replace(/[*_`]/g, ""))) return null;

    const ticked = tool_uses.some((use) => use.ok && use.name == "complete_plan_step");
    const on_last = plan.current_step != null && plan.current_step + 1 >= plan.total_steps;

    if (ticked && on_last && plan.status == "active") return null;

    const where =
        plan.current_step == null
            ? `${plan.status}`
            : `${plan.status}, at step ${plan.current_step + 1} of ${plan.total_steps}`;

    const fix =
        plan.status == "paused"
            ? `To finish it, the user resumes it on its card (or asks you to, and you use update_plan with status "active"), and its step is then worked and ticked with complete_plan_step.`
            : `Finish its current step with complete_plan_step first, or write where it really stands.`;

    return `Your message says Plan #${plan.id} is over, but the app's record has it ${where}. Write where the plan really stands. ${fix}`;
}
