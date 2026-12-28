import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import computerRef from "@/src/utils/computer-ref";
import formatDuration from "@/src/utils/format-duration";

type Params = {
    process: Pick<
        BUN_SQLITE_COBBLE_BOT_PROCESSES,
        "id" | "title" | "status" | "exit_code" | "stopped_by" | "started_at" | "finished_at" | "computer_id"
    >;
    now?: number;
};

/**
 * One line on a background process for the bot that started it.
 */
export default function describeBotProcess({ process, now = Date.now() }: Params) {
    const ran = formatDuration({ ms: (Number(process.finished_at) || now) - Number(process.started_at) });
    const state =
        process.status == "running"
            ? `running for ${ran}`
            : process.status == "completed"
              ? `finished after ${ran}`
              : process.status == "failed"
                ? `failed after ${ran}, exit code ${process.exit_code ?? "unknown"}`
                : process.status == "cancelled"
                  ? `stopped by ${process.stopped_by == "bot" ? "you" : "the user"} after ${ran}`
                  : `gone after ${ran} without an exit code (its computer restarted, or something ended it)`;

    return `Process #${process.id} "${process.title}" on ${computerRef({ id: Number(process.computer_id) })}: ${state}`;
}
