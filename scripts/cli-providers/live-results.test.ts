import { expect, test } from "bun:test";
import { CliFailure } from "../../cli-providers/response";
import { outcome, summary } from "./live-results";

test("live results distinguish subscription limits from failed behaviour and redact errors", () => {
    const signal = new AbortController().signal;
    expect(outcome(new CliFailure("authentication"), "", signal)).toBe("UNAUTHENTICATED");
    expect(outcome(new Error("sensitive"), "rate_limit", signal)).toBe("QUOTA_EXHAUSTED");
    expect(outcome(new Error("sensitive"), "", signal)).toBe("FAIL_OUTCOME");
    expect(outcome(new Error("BLOCKED"), "", signal)).toBe("BLOCKED");
    expect(outcome(new Error(), "", AbortSignal.abort())).toBe("INTERRUPTED");
});

test("incomplete coverage cannot count as passed", () => {
    expect(summary(["PASS", "FAIL_OUTCOME", "QUOTA_EXHAUSTED"], 5)).toEqual({
        planned: 5,
        passed: 1,
        failed: 1,
        blocked: 1,
        skipped: 2,
    });
});
