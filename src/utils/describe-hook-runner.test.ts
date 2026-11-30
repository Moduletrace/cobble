import { describe, expect, test } from "bun:test";
import type { BotHookWithNames } from "@/src/types";
import describeBotHook from "./describe-bot-hook";
import describeHookRunner from "./describe-hook-runner";

const base = {
    id: 2,
    title: "WhatsApp",
    source: "url",
    enabled: 1,
    run_count: 0,
} as BotHookWithNames;

describe("describeHookRunner", () => {
    test("says nothing for a hook without a runner", () => {
        expect(describeHookRunner({ hook: base })).toBe("");
    });

    test("names a failed check, its time and the fix", () => {
        const text = describeHookRunner({
            hook: {
                ...base,
                runner_command: "./run.sh",
                runner_dir: "whatsapp",
                runner_computer_id: 1,
                runner_checked_at: Date.UTC(2026, 10, 30, 8, 5),
                runner_last_error: "Its folder isn't there: /home/cb-4/workspace/whatsapp",
            },
        });

        expect(text).toContain("runner `./run.sh` starts in \"whatsapp\" inside your ~ or the bot's folder on computer 1");
        expect(text).toContain("NOT RUNNING, the check failed (last checked 2026-11-30T08:05:00.000Z)");
        expect(text).toContain("Its folder isn't there: /home/cb-4/workspace/whatsapp");
        expect(text).toContain("propose_hook");
    });

    test("says a running runner is up and since when", () => {
        expect(
            describeHookRunner({
                hook: {
                    ...base,
                    runner_command: "./run.sh",
                    runner_pid: 42,
                    runner_started_at: Date.UTC(2026, 10, 30, 8, 0),
                    runner_checked_at: Date.UTC(2026, 10, 30, 8, 5),
                },
            }),
        ).toBe(
            "runner `./run.sh` starts in the bot's folder: running since 2026-11-30T08:00:00.000Z, last checked 2026-11-30T08:05:00.000Z",
        );
    });

    test("gives the absolute folder when it knows the bot", () => {
        const text = describeHookRunner({
            hook: { ...base, bot_id: 4, user_id: 1, bot_kind: "worker", runner_command: "./run.sh", runner_dir: "whatsapp", runner_last_error: "x" },
        });

        expect(text).toContain('starts in /home/cb-4/workspace/users/1/whatsapp, else /home/cb-4/workspace/whatsapp (runner_dir "whatsapp": your ~ first, else the bot\'s folder)');
    });

    test("is part of the hook a bot lists", () => {
        expect(
            describeBotHook({ hook: { ...base, runner_command: "./run.sh", runner_last_error: "It isn't running." } }),
        ).toContain("NOT RUNNING");
    });
});
