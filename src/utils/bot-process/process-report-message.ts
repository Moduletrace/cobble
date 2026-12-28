import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import computerRef from "@/src/utils/computer-ref";
import formatDuration from "@/src/utils/format-duration";
import tailFence from "./tail-fence";

type Params = {
    process: Pick<
        BUN_SQLITE_COBBLE_BOT_PROCESSES,
        "id" | "title" | "status" | "exit_code" | "output" | "started_at" | "finished_at" | "computer_id" | "cwd"
    >;
    /**
     * How much of the end of its output goes in.
     */
    output_chars: number;
};

/**
 * What a background process's conversation is told when it ends (markdown):
 * how it ended, how long it ran, where, and the end of what it printed.
 */
export default function processReportMessage({ process, output_chars }: Params) {
    const ran = formatDuration({ ms: Number(process.finished_at) - Number(process.started_at) });
    const name = `**${(process.title || "Background process").replace(/\*/g, "")}** (process #${process.id})`;
    const outcome =
        process.status == "completed"
            ? `${name} finished after ${ran}.`
            : process.status == "cancelled"
              ? `${name} was stopped by the user after ${ran}, before it finished.`
              : process.status == "failed"
                ? `${name} failed after ${ran} with exit code ${process.exit_code ?? "unknown"}.`
                : `${name} is gone after ${ran} without an exit code: its computer restarted, or something ended it. What it left may be incomplete.`;
    const place = `It ran on ${computerRef({ id: Number(process.computer_id) })}${process.cwd ? ` in \`${process.cwd}\`` : ""}.`;
    const output = (process.output || "").trim();

    if (!output) return `${outcome} ${place} It printed nothing${process.status == "lost" ? " that could be read" : ""}.`;

    const until = process.status == "cancelled" ? "Its output up to then" : "Its output";

    return `${outcome} ${place}\n\n${until}${output.length > output_chars ? " (the end)" : ""}:\n\n${tailFence({ text: output, max_chars: output_chars })}`;
}
