import { describe, expect, test } from "bun:test";
import routineSubtitle from "./routine-subtitle";

const now = Date.UTC(2026, 9, 19, 8, 30);

describe("routineSubtitle", () => {
    test("names the bot, workspace, schedule and next run", () => {
        expect(
            routineSubtitle({
                cron_job: {
                    bot_name: "Scout",
                    workspace_name: "Launch",
                    schedule: "0 9 * * *",
                    enabled: 1,
                    next_run_at: now + 30 * 60 * 1000,
                },
                now,
            }),
        ).toBe("Scout · Launch · Every day at 09:00 UTC (0 9 * * *) · next in 30m");
    });

    test("shows the last error instead, and no next run when paused", () => {
        expect(
            routineSubtitle({
                cron_job: { bot_name: "Scout", schedule: "@daily", enabled: 0, next_run_at: now, last_error: "Skipped a run." },
                now,
            }),
        ).toBe("Scout · Every day at 00:00 UTC (@daily) · Skipped a run.");
        expect(routineSubtitle({ cron_job: { bot_name: "Scout", schedule: "@daily", enabled: 0, next_run_at: now }, now })).toBe(
            "Scout · Every day at 00:00 UTC (@daily)",
        );
    });

    test("leaves out the bot and workspace in a conversation's own modal", () => {
        expect(
            routineSubtitle({
                cron_job: {
                    bot_name: "Scout",
                    workspace_name: "Launch",
                    schedule: "0 9 * * *",
                    enabled: 1,
                    next_run_at: now + 30 * 60 * 1000,
                },
                now,
                show_bot: false,
                show_workspace: false,
            }),
        ).toBe("Every day at 09:00 UTC (0 9 * * *) · next in 30m");
    });
    test("shows a one-off's time, and that it's running once it has no next run", () => {
        const run_at = now + 2 * 60 * 60 * 1000;

        expect(
            routineSubtitle({
                cron_job: { bot_name: "Scout", schedule: "", run_at, enabled: 1, next_run_at: run_at },
                now,
            }),
        ).toBe("Scout · once at 2026-10-19 10:30 UTC · next in 2h");
        expect(
            routineSubtitle({
                cron_job: { bot_name: "Scout", schedule: "", run_at, enabled: 1, next_run_at: null as unknown as undefined },
                now,
            }),
        ).toBe("Scout · once at 2026-10-19 10:30 UTC · running");
    });
});
