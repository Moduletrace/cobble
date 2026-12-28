import type { BotProcessView } from "@/src/types";
import formatDuration from "@/src/utils/format-duration";

type Params = {
    process: Pick<BotProcessView, "started_at" | "finished_at">;
    now: number;
};

/**
 * How long a background process has run, or ran, in whole seconds.
 */
export default function processRunTime({ process, now }: Params) {
    const ms = Math.max(1000, (process.finished_at || now) - process.started_at);

    return formatDuration({ ms: Math.floor(ms / 1000) * 1000 });
}
