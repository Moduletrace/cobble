import { CliFailure } from "../../cli-providers/response";

export function outcome(error: unknown, companion: string, signal: AbortSignal) {
    const reason = error instanceof CliFailure ? error.kind : companion;
    if (reason === "authentication") return "UNAUTHENTICATED";
    if (reason === "rate_limit") return "QUOTA_EXHAUSTED";
    if (signal.aborted) return "INTERRUPTED";
    if (error instanceof Error && error.message === "BLOCKED") return "BLOCKED";
    return reason ? "FAIL_" + reason.toUpperCase() : "FAIL_OUTCOME";
}

export function summary(statuses: string[], planned: number) {
    return {
        planned,
        passed: statuses.filter((status) => status === "PASS").length,
        failed: statuses.filter((status) => status.startsWith("FAIL_")).length,
        blocked: statuses.filter((status) => status !== "PASS" && !status.startsWith("FAIL_")).length,
        skipped: planned - statuses.length,
    };
}
