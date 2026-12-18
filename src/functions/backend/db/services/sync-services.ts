import { createHash } from "node:crypto";
import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import { ServiceKeeperProtocol, ServiceKeeperScript, ServiceKeeperVersion } from "@/src/data/service-keeper-script";
import runComputerCommand from "@/src/functions/backend/computers/run-computer-command";
import writeComputerFile from "@/src/functions/backend/computers/write-computer-file";
import logEvent, { logError } from "@/src/functions/backend/logger";
import composeComputerEnvFiles from "@/src/harness/tools/computer/compose-computer-env-files";
import computerNotReadyMessage from "@/src/utils/computer-not-ready-message";
import computerRunDirs, { type ComputerRunDirs } from "@/src/utils/computer-work-dirs";
import { serviceDirs, serviceFile } from "@/src/utils/service-paths";
import type { ServiceRow } from "@/src/utils/service-view";
import type { ComputerAddress } from "../computers/grab-computer-target";
import grabComputerTarget from "../computers/grab-computer-target";
import grabComputerEnvs from "../envs/grab-computer-envs";
import { ServiceSelectSql } from "./service-query";

type Params = {
    /**
     * Only this computer's services (a change just made to one); the cron
     * checks every computer.
     */
    computer_id?: number | string | null;
    /**
     * Start these again even though nothing about them changed (Restart).
     */
    restart_ids?: number[];
    /**
     * Delete these services' logs once stopped (they are being deleted).
     */
    forget_ids?: number[];
};

export type ServiceSync = {
    ok: boolean;
    checked: number;
    running: number;
    error?: string;
};

type Group = {
    computer_id: number;
    bot_dirs: ComputerRunDirs | null;
    workspace_id: number | null;
    rows: ServiceRow[];
};

type KeeperResult = {
    id: number;
    pid?: number | null;
    status?: string;
    started_at?: number | null;
    exit_code?: number | null;
    restarts?: number;
    healthy_at?: number | null;
    health_output?: string | null;
    error?: string | null;
};

/**
 * Keeps every service running and healthy: the only writer of a
 * service's state. Services are grouped by computer and account (a bot
 * in one place, or the main user), each group's keeper
 * (`ServiceKeeperScript`) is written with what should run, and it starts,
 * checks, restarts and stops exactly that. A group is checked while one of
 * its services is on or still running, so turning the last one off stops
 * it. Never throws; run every minute by the `sync-services` cron (and at
 * boot) and after any change to a service.
 */
export default async function syncServices({ computer_id, restart_ids = [], forget_ids = [] }: Params = {}): Promise<ServiceSync> {
    const sync: ServiceSync = { ok: true, checked: 0, running: 0 };

    try {
        const rows =
            (
                await BunSQLite.sql<ServiceRow>({
                    sql: `${ServiceSelectSql}
                        WHERE c.connection != 'ssh'
                        ${computer_id ? "AND s.computer_id = ?" : ""}
                        ORDER BY s.id`,
                    values: computer_id ? [Number(computer_id)] : [],
                })
            ).payload || [];

        const groups = new Map<string, Group>();

        for (const row of rows) {
            const bot_id = row.bot_id ? Number(row.bot_id) : null;
            const workspace_id = bot_id && row.workspace_id ? Number(row.workspace_id) : null;
            const key = `${Number(row.computer_id)}:${bot_id || "main"}:${workspace_id || 0}`;
            const group = groups.get(key) || {
                computer_id: Number(row.computer_id),
                bot_dirs: bot_id
                    ? computerRunDirs({ bot_id, bot_kind: row.bot_kind, user_id: Number(row.user_id) || 0, workspace_id })
                    : null,
                workspace_id,
                rows: [],
            };

            group.rows.push(row);
            groups.set(key, group);
        }

        const addresses = new Map<number, ComputerAddress | null>();

        for (const group of groups.values()) {
            const active = group.rows.some(
                (row) =>
                    Number(row.enabled) != 0 ||
                    row.pid ||
                    !["stopped", "unknown"].includes(row.status || "unknown") ||
                    forget_ids.includes(Number(row.id)),
            );

            if (!active) continue;

            if (!addresses.has(group.computer_id)) {
                addresses.set(group.computer_id, await grabComputerTarget({ computer_id: group.computer_id }).catch(() => null));
            }

            const address = addresses.get(group.computer_id);

            if (!address || address.ready !== true || address.connection != "docker") {
                const error = !address
                    ? "The computer has no container."
                    : address.ready !== true
                      ? computerNotReadyMessage(address)
                      : "The computer is an SSH server: services need a Docker computer.";

                for (const row of group.rows) {
                    if (Number(row.enabled) != 0) await recordFailure({ row, error });
                }

                continue;
            }

            try {
                await runGroup({ group, computer: address, restart_ids, forget_ids, sync });
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);

                for (const row of group.rows) {
                    if (Number(row.enabled) != 0) await recordFailure({ row, error: message });
                }
            }
        }
    } catch (error) {
        sync.ok = false;
        sync.error = error instanceof Error ? error.message : String(error);
    }

    return sync;
}

async function runGroup({
    group,
    computer,
    restart_ids,
    forget_ids,
    sync,
}: {
    group: Group;
    computer: ComputerAddress & { ready: true; connection: "docker" };
    restart_ids: number[];
    forget_ids: number[];
    sync: ServiceSync;
}) {
    const base = { bot_dirs: group.bot_dirs, workspace_id: group.workspace_id };
    const run_as = group.bot_dirs?.run_as || null;
    const services: Record<string, unknown>[] = [];
    const versions = new Map<number, string>();

    for (const row of group.rows) {
        if (Number(row.enabled) == 0) continue;

        try {
            const bot_dirs = row.bot_id
                ? computerRunDirs({
                      bot_id: Number(row.bot_id),
                      bot_kind: row.bot_kind,
                      user_id: Number(row.user_id) || 0,
                      workspace_id: group.workspace_id,
                  })
                : null;
            const cwds = serviceDirs({ bot_dirs, dir: row.dir });
            const envs = await grabComputerEnvs({
                computer_id: group.computer_id,
                bot_id: row.bot_id,
                user_id: row.bot_id ? row.user_id : null,
                workspace_id: group.workspace_id,
            });
            const health = {
                type: row.health_check || "none",
                target: row.health_target || "",
                timeout: Number(row.health_timeout_seconds) || 5,
                failures: Number(row.health_failures) || 3,
            };
            const version = createHash("sha256")
                .update(
                    JSON.stringify({
                        script: ServiceKeeperVersion,
                        command: (row.command || "").trim(),
                        cwds,
                        port: row.port || null,
                        health,
                        policy: row.restart_policy || "always",
                        envs: [...envs].map((env) => [env.key, env.value]).sort(([a], [b]) => String(a).localeCompare(String(b))),
                    }),
                )
                .digest("hex")
                .slice(0, 32);

            await writeComputerFile({
                computer,
                path: serviceFile({ ...base, file: `${row.id}.env.json` }),
                content: composeComputerEnvFiles({ envs }).json,
                mode: 0o600,
                run_as,
            });

            versions.set(Number(row.id), version);
            services.push({
                id: Number(row.id),
                command: row.command || "",
                cwds,
                port: row.port ? Number(row.port) : null,
                version,
                restart_policy: row.restart_policy || "always",
                health,
            });
        } catch (error) {
            await recordFailure({ row, error: error instanceof Error ? error.message : String(error) });
        }
    }

    await writeComputerFile({
        computer,
        path: serviceFile({ ...base, file: "keeper.py" }),
        content: ServiceKeeperScript,
        mode: 0o700,
        run_as,
    });

    await writeComputerFile({
        computer,
        path: serviceFile({ ...base, file: "desired.json" }),
        content: JSON.stringify({
            protocol: ServiceKeeperProtocol,
            version: ServiceKeeperVersion,
            stop_ms: AppData.ServiceStopMs,
            log_max_bytes: AppData.ServiceLogMaxBytes,
            backoff_max_ms: AppData.ServiceRestartBackoffMaxMs,
            restart: restart_ids.filter((id) => versions.has(id)),
            forget: forget_ids,
            services,
        }),
        mode: 0o600,
        run_as,
    });

    const res = await runComputerCommand({
        computer,
        command: `python3 ${serviceFile({ ...base, file: "keeper.py" })}`,
        timeout_ms: AppData.ServiceKeeperExecTimeoutMs,
        run_as,
    });
    const parsed = JSON.parse(res.output.trim().split("\n").filter(Boolean).pop() || "{}") as {
        ok?: boolean;
        error?: string;
        services?: KeeperResult[];
    };
    const results = new Map((parsed.services || []).map((result) => [Number(result.id), result]));

    for (const row of group.rows) {
        const id = Number(row.id);

        if (!versions.has(id)) {
            if (Number(row.enabled) == 0) await recordStopped({ row });
            continue;
        }

        sync.checked++;

        const result = results.get(id);

        if (!result) {
            await recordFailure({ row, error: parsed.error || "The check said nothing about it." });
            continue;
        }

        if (result.pid) sync.running++;

        const error = result.error ? String(result.error).slice(0, AppData.ServiceErrorChars) : null;

        await BunSQLite.sql({
            sql: `UPDATE services SET status = ?, pid = ?, started_at = ?, exit_code = ?, restart_count = ?,
                healthy_at = ?, health_output = ?, last_error = ?, version = ?, checked_at = ? WHERE id = ?`,
            values: [
                result.status || "unknown",
                result.pid ? Number(result.pid) : null,
                result.started_at ? Number(result.started_at) : null,
                result.exit_code === null || result.exit_code === undefined ? null : Number(result.exit_code),
                Number(result.restarts) || 0,
                result.healthy_at ? Number(result.healthy_at) : null,
                result.health_output ? String(result.health_output).slice(0, AppData.ServiceErrorChars) : null,
                result.status === "starting" && !error ? row.last_error ?? null : error,
                versions.get(id) || null,
                Date.now(),
                id,
            ],
        });

        if (!error && row.last_error && result.pid && result.status === "running") {
            await logEvent({
                title: "Service recovered", category: "system", user_id: Number(row.user_id) || undefined,
                plain_text: "Service " + (row.name || id) + " is running again.",
                metadata: { service_id: id, computer_id: group.computer_id },
            }).catch(() => {});
        }

        if (error && !row.last_error && ["failed", "unhealthy", "backoff"].includes(result.status || "")) {
            await logError({
                title: `Service "${row.name || id}" isn't healthy`,
                category: "system",
                user_id: Number(row.user_id) || undefined,
                error,
                metadata: { service_id: id, computer_id: group.computer_id },
            }).catch(() => {});
        }
    }
}

/**
 * Stores why a service isn't up; a check that finds the same fault again
 * only moves its time, so it isn't logged every minute.
 */
async function recordFailure({ row, error }: { row: ServiceRow; error: string }) {
    const message = error.slice(0, AppData.ServiceErrorChars);

    await BunSQLite.sql({
        sql: `UPDATE services SET status = 'failed', pid = NULL, checked_at = ?, last_error = ? WHERE id = ?`,
        values: [Date.now(), message, Number(row.id)],
    });

    if (row.last_error) return;

    await logError({
        title: `Service "${row.name || row.id}" isn't running`,
        category: "system",
        user_id: Number(row.user_id) || undefined,
        error: message,
        metadata: { service_id: Number(row.id), computer_id: Number(row.computer_id) },
    }).catch(() => {});
}

async function recordStopped({ row }: { row: ServiceRow }) {
    if (row.status == "stopped" && !row.pid) return;

    await BunSQLite.sql({
        sql: `UPDATE services SET status = 'stopped', pid = NULL, checked_at = ?, last_error = NULL WHERE id = ?`,
        values: [Date.now(), Number(row.id)],
    });
}
