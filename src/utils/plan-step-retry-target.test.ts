import { describe, expect, test } from "bun:test";
import planStepRetryTarget from "./plan-step-retry-target";

describe("planStepRetryTarget", () => {
    test("a failed step of a plan its failure paused is retried as that step (Plan #2)", () => {
        expect(planStepRetryTarget({ plan_id: 2, job_session_id: 102, plan: { session_id: 102, status: "paused" } })).toBe(true);
    });

    test("a reply that was not a plan step is retried as a reply", () => {
        expect(planStepRetryTarget({ plan_id: 0, job_session_id: 102, plan: null })).toBe(false);
    });

    test("a plan the user ended or resumed meanwhile is left alone", () => {
        for (const status of ["cancelled", "done", "active"]) {
            expect(planStepRetryTarget({ plan_id: 2, job_session_id: 102, plan: { session_id: 102, status } })).toBe(false);
        }
    });

    test("a plan of another conversation is never picked up from here", () => {
        expect(planStepRetryTarget({ plan_id: 2, job_session_id: 7, plan: { session_id: 102, status: "paused" } })).toBe(false);
    });
});
