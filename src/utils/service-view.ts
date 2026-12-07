import type { BUN_SQLITE_COBBLE_SERVICES } from "@/db/types/db";
import type { ServiceHealthCheck, ServiceRestartPolicy, ServiceStatus } from "@/src/dict/service-dict";
import type { ServiceView } from "@/src/types";
import computerWorkerAccount from "@/src/utils/computer-worker-account";

export type ServiceRow = BUN_SQLITE_COBBLE_SERVICES & {
    computer_name?: string | null;
    computer_hostname?: string | null;
    bot_name?: string | null;
    bot_kind?: string | null;
    workspace_name?: string | null;
};

/**
 * Whose account a service runs as, in words.
 */
export function serviceRunsAs({ bot_id, bot_kind }: { bot_id?: number | null; bot_kind?: string | null }) {
    if (!bot_id) return "the computer's main user";

    if (bot_kind == "coordinator") return "the computer's main user (the coordinator's folder)";

    return computerWorkerAccount({ bot_id }).name;
}

/**
 * A `services` row with its names, as everything that shows one reads it.
 */
export default function serviceView({ row }: { row: ServiceRow }): ServiceView {
    const port = row.port ? Number(row.port) : null;
    const hostname = row.computer_hostname || null;
    const bot_id = row.bot_id ? Number(row.bot_id) : null;

    return {
        id: Number(row.id),
        name: row.name || `Service ${row.id}`,
        description: row.description || "",
        computer_id: Number(row.computer_id),
        computer_name: row.computer_name || `Computer ${row.computer_id}`,
        computer_hostname: hostname,
        bot_id,
        bot_name: row.bot_name || null,
        bot_kind: row.bot_kind || null,
        workspace_id: row.workspace_id ? Number(row.workspace_id) : null,
        workspace_name: row.workspace_name || null,
        runs_as: serviceRunsAs({ bot_id, bot_kind: row.bot_kind }),
        command: row.command || "",
        dir: row.dir || "",
        port,
        address: port && hostname ? `${hostname}:${port}` : null,
        health_check: (row.health_check || "none") as ServiceHealthCheck,
        health_target: row.health_target || "",
        health_timeout_seconds: Number(row.health_timeout_seconds) || 5,
        health_failures: Number(row.health_failures) || 3,
        restart_policy: (row.restart_policy || "always") as ServiceRestartPolicy,
        enabled: Number(row.enabled) != 0,
        status: (Number(row.enabled) == 0 ? "stopped" : row.status || "unknown") as ServiceStatus,
        pid: row.pid ? Number(row.pid) : null,
        started_at: row.started_at ? Number(row.started_at) : null,
        checked_at: row.checked_at ? Number(row.checked_at) : null,
        healthy_at: row.healthy_at ? Number(row.healthy_at) : null,
        exit_code: row.exit_code === null || row.exit_code === undefined ? null : Number(row.exit_code),
        restart_count: Number(row.restart_count) || 0,
        health_output: row.health_output || null,
        last_error: row.last_error || null,
        user_id: row.user_id ? Number(row.user_id) : null,
    };
}
