import type { BotProcessStatus } from "@/src/dict/bot-process-dict";
import type { ProcessCheck } from "./parse-process-check";

type Params = {
    check: Pick<ProcessCheck, "state" | "exit_code">;
    /**
     * Someone asked for it to be stopped, which its exit code can't tell.
     */
    stopped: boolean;
};

/**
 * What a background process that no longer runs came to.
 */
export default function processEndStatus({ check, stopped }: Params): BotProcessStatus {
    if (stopped) return "cancelled";
    if (check.state != "exited") return "lost";

    return check.exit_code === 0 ? "completed" : "failed";
}
