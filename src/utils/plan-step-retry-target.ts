type Params = {
    /**
     * The failed job's `params.plan_id`, if it was a plan's step.
     */
    plan_id: number;
    job_session_id: number;
    plan: { session_id?: number | string | null; status?: string | null } | null;
};

/**
 * Whether Retry on a failed reply should run it again as its plan's step.
 * A failed step pauses its plan (`pauseFailedPlanStep`), and an ordinary
 * reply can't tick a step of a paused plan, so Retry used to answer with a
 * run that could only fail to finish it, or claim it had (job 810, Plan #2).
 * Only a plan of the same conversation that is still paused is picked up
 * again: one the user ended or resumed meanwhile is left as it is.
 */
export default function planStepRetryTarget({ plan_id, job_session_id, plan }: Params) {
    if (!plan_id || !plan) return false;

    if (Number(plan.session_id) != job_session_id) return false;

    return plan.status == "paused";
}
