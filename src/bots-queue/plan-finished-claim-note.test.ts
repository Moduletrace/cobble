import { describe, expect, test } from "bun:test";
import claimsWorkUnderWay from "@/src/utils/claims-work-under-way";
import planFinishedClaimNote from "./plan-finished-claim-note";

const paused = { id: 2, status: "paused", current_step: 2, total_steps: 3 };
const active_last = { id: 2, status: "active", current_step: 2, total_steps: 3 };

describe("planFinishedClaimNote", () => {
    test("a paused plan claimed as finished is sent back (job 810)", () => {
        const note = planFinishedClaimNote({
            plan: paused,
            text: "**All tasks complete.** Plan #2 finished.",
            tool_uses: [{ name: "complete_plan_step", ok: false }],
        });

        expect(note).toContain("Plan #2 is over");
        expect(note).toContain("paused, at step 3 of 3");
        expect(note).toContain("update_plan");
    });

    test("the run that ticked the last step may say the plan is finished", () => {
        expect(
            planFinishedClaimNote({
                plan: active_last,
                text: "Plan #2 is now complete.",
                tool_uses: [{ name: "complete_plan_step", ok: true }],
            }),
        ).toBeNull();
    });

    test("a step's completion is not the plan's", () => {
        expect(
            planFinishedClaimNote({ plan: paused, text: "Plan #2 Step 3 (cross-task wrap-up) complete.", tool_uses: [] }),
        ).toBeNull();
    });

    test("a message that claims nothing about the plan, or a run with no plan, passes", () => {
        expect(planFinishedClaimNote({ plan: paused, text: "Task #8 is done.", tool_uses: [] })).toBeNull();
        expect(planFinishedClaimNote({ plan: null, text: "Plan #2 finished.", tool_uses: [] })).toBeNull();
    });

    test("the fault note promises no work of its own", () => {
        const note = planFinishedClaimNote({ plan: paused, text: "The plan is finished.", tool_uses: [] })!;

        expect(claimsWorkUnderWay({ text: note })).toBe(false);
    });
});
