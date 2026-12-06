import { describe, expect, test } from "bun:test";
import describeCronJob from "./describe-cron-job";

describe("describeCronJob", () => {
    test("describes a running schedule", () => {
        expect(
            describeCronJob({
                cron_job: {
                    id: 3,
                    title: "Morning digest",
                    schedule: "0 9 * * MON-FRI",
                    enabled: 1,
                    next_run_at: Date.UTC(2026, 9, 20, 9),
                    run_count: 1,
                    workspace_name: "Launch",
                    computer_id: 2,
                },
            }),
        ).toBe(
            `#3 "Morning digest", \`0 9 * * MON-FRI\` (UTC), in the workspace Launch, on computer 2, next run 2026-10-20T09:00:00.000Z, 1 run so far`,
        );
    });

    test("describes a paused one-off with an error", () => {
        expect(
            describeCronJob({
                cron_job: {
                    id: 4,
                    title: "Remind me",
                    schedule: "30 14 21 10 *",
                    enabled: 0,
                    run_count: 0,
                    max_runs: 1,
                    last_error: "This bot has no access to that computer.",
                },
            }),
        ).toBe(
            `#4 "Remind me", \`30 14 21 10 *\` (UTC), in your own chat, paused, 0 of 1 runs so far, last error: This bot has no access to that computer.`,
        );
    });

    test("names the bot that runs a schedule in its own chat when someone else reads it", () => {
        expect(
            describeCronJob({
                cron_job: {
                    id: 4,
                    title: "Remind me",
                    schedule: "30 14 21 10 *",
                    enabled: 0,
                    run_count: 0,
                    max_runs: 1,
                },
                owner: "Personal Assistant",
            }),
        ).toBe(`#4 "Remind me", \`30 14 21 10 *\` (UTC), in Personal Assistant's own chat, paused, 0 of 1 runs so far`);
    });

    test("a workspace is named as the workspace, whoever reads it", () => {
        expect(
            describeCronJob({
                cron_job: {
                    id: 3,
                    title: "Morning digest",
                    schedule: "0 9 * * MON-FRI",
                    enabled: 1,
                    run_count: 1,
                    workspace_name: "Launch",
                },
                owner: "Personal Assistant",
            }),
        ).toContain("in the workspace Launch");
    });
    test("describes a one-off waiting for its time", () => {
        expect(
            describeCronJob({
                cron_job: {
                    id: 5,
                    title: "Send the report",
                    schedule: "",
                    run_at: Date.UTC(2026, 9, 21, 14, 30),
                    enabled: 1,
                    next_run_at: Date.UTC(2026, 9, 21, 14, 30),
                    run_count: 0,
                },
            }),
        ).toBe(
            `#5 "Send the report", one-off at 2026-10-21T14:30:00.000Z (deleted once its run succeeds), in your own chat, next run 2026-10-21T14:30:00.000Z`,
        );
    });

    test("describes a one-off whose run failed as waiting for a new time", () => {
        expect(
            describeCronJob({
                cron_job: {
                    id: 6,
                    title: "Send the report",
                    schedule: "",
                    run_at: Date.UTC(2026, 9, 21, 14, 30),
                    enabled: 0,
                    next_run_at: null as unknown as undefined,
                    run_count: 1,
                    last_error: "Its run failed: no model. Give it a new time to run it again.",
                },
            }),
        ).toBe(
            `#6 "Send the report", one-off at 2026-10-21T14:30:00.000Z (deleted once its run succeeds), in your own chat, off until it's given a new time (run_at), last error: Its run failed: no model. Give it a new time to run it again.`,
        );
    });
});
