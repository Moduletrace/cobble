import type { BotProcessView } from "@/src/types";

export type ProcessStateLabel = {
    title: string;
    tone: "gray" | "success" | "warning" | "error";
};

/**
 * Where a background process stands, as the user reads it.
 */
export default function processStateLabel({ process }: { process: Pick<BotProcessView, "status" | "exit_code"> }): ProcessStateLabel {
    switch (process.status) {
        case "completed":
            return { title: "Finished", tone: "success" };
        case "failed":
            return { title: `Failed (exit code ${process.exit_code ?? "unknown"})`, tone: "error" };
        case "cancelled":
            return { title: "Stopped", tone: "warning" };
        case "lost":
            return { title: "Lost", tone: "warning" };
        default:
            return { title: "Running", tone: "gray" };
    }
}
