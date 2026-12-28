import { describe, expect, test } from "bun:test";
import processEndStatus from "./process-end-status";
import processReportMessage from "./process-report-message";

const base = {
    id: 7,
    title: "Rendering the intro",
    started_at: 1_000,
    finished_at: 601_000,
    computer_id: 3,
    cwd: "/home/cb-4/workspace/users/1",
    output: "Fra:1\nFra:240\nSaved: intro.mp4",
};

describe("processEndStatus", () => {
    test("reads the exit code, unless someone stopped it", () => {
        expect(processEndStatus({ check: { state: "exited", exit_code: 0 }, stopped: false })).toBe("completed");
        expect(processEndStatus({ check: { state: "exited", exit_code: 2 }, stopped: false })).toBe("failed");
        expect(processEndStatus({ check: { state: "gone", exit_code: null }, stopped: false })).toBe("lost");
        expect(processEndStatus({ check: { state: "gone", exit_code: null }, stopped: true })).toBe("cancelled");
    });
});

describe("processReportMessage", () => {
    test("a finished one says how long, where, and what it printed", () => {
        const text = processReportMessage({ process: { ...base, status: "completed", exit_code: 0 }, output_chars: 1000 });

        expect(text).toContain("**Rendering the intro** (process #7) finished after 10m.");
        expect(text).toContain("[computer:3]");
        expect(text).toContain("Its output:\n\n```text\nFra:1\nFra:240\nSaved: intro.mp4\n```");
    });

    test("one the user stopped carries its output up to then", () => {
        const text = processReportMessage({ process: { ...base, status: "cancelled" }, output_chars: 1000 });

        expect(text).toContain("was stopped by the user after 10m, before it finished");
        expect(text).toContain("Its output up to then:");
        expect(text).toContain("Fra:240");
    });

    test("a long output keeps its end from a line's start, and can't close its own fence", () => {
        const output = `${"x".repeat(500)}\n\`\`\`\nend`;
        const text = processReportMessage({ process: { ...base, status: "failed", exit_code: 1, output }, output_chars: 20 });

        expect(text).toContain("exit code 1");
        expect(text).toContain("(the end):\n\n````text\n```\nend\n````");
        expect(text).not.toContain("xxx");
    });
});
