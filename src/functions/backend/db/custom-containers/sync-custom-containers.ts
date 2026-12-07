import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import dockerRequest from "@/src/functions/backend/docker/docker-request";
import inspectCustomContainer from "@/src/functions/backend/docker/inspect-custom-container";
import { logError } from "@/src/functions/backend/logger";
import { customContainerConfigVersion, customContainerName } from "@/src/utils/custom-container-config";
import customContainerStatus from "./custom-container-status";
import parseCustomContainerRow from "./parse-custom-container-row";
import provisionCustomContainer, { ProvisioningContainers } from "./provision-custom-container";
import resolveContainerEnv from "./resolve-container-env";

/**
 * Reads every custom container's state from docker and keeps it as it
 * should be: one turned on that docker lost is set up again, one that
 * docker marks unhealthy is restarted when the row asks for it (docker
 * itself never restarts an unhealthy container), one turned off that runs
 * anyway is stopped, one whose env value changed in Settings >
 * Environment is made again with the new value. A setup interrupted by a restart (still `creating`
 * with nothing setting it up) is started again. Never throws; run every
 * minute by the `sync-custom-containers` cron, and at boot.
 */
export default async function syncCustomContainers() {
    const rows =
        (await BunSQLite.sql<BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS>({ sql: `SELECT * FROM custom_containers ORDER BY id` })).payload ||
        [];

    for (const row of rows) {
        const id = Number(row.id);

        if (ProvisioningContainers.has(id)) continue;

        try {
            const name = customContainerName({ slug: row.slug || "" });
            const enabled = Number(row.enabled) != 0;

            if (row.status == "creating" || row.status == "building") {
                provisionCustomContainer({ container_id: id });
                continue;
            }

            const state = await inspectCustomContainer({ container: name });

            if (!state) {
                if (enabled && row.status != "failed") {
                    await logError({
                        title: `Container ${row.name} was gone`,
                        category: "system",
                        error: `Docker had no container ${name}; setting it up again.`,
                        metadata: { custom_container_id: id },
                    }).catch(() => {});
                    provisionCustomContainer({ container_id: id });
                } else if (!enabled) {
                    await record({ id, status: "stopped" });
                }
                continue;
            }

            if (enabled && row.status != "failed") {
                const { data } = await parseCustomContainerRow({ row });
                const { env, missing } = await resolveContainerEnv({ refs: data.env });

                if (!missing.length && row.config_version && row.config_version != customContainerConfigVersion({ data, env })) {
                    await logError({
                        title: `Container ${row.name} is made again`,
                        category: "system",
                        error: `What it is made from changed (an env value in Settings > Environment); recreating it.`,
                        metadata: { custom_container_id: id },
                    }).catch(() => {});
                    provisionCustomContainer({ container_id: id });
                    continue;
                }
            }

            if (!enabled) {
                if (state.state == "running" || state.state == "restarting") {
                    await dockerRequest({
                        method: "POST",
                        path: `/containers/${encodeURIComponent(name)}/stop`,
                        query: { t: AppData.ComputerStopTimeoutSeconds },
                    });
                }
                await record({ id, status: "stopped", ip_address: null });
                continue;
            }

            let status = customContainerStatus({ state });
            let restarts = Math.max(Number(row.restart_count) || 0, state.restart_count);
            let error = state.error || (status == "exited" ? `It exited (code ${state.exit_code ?? "unknown"}).` : null);

            if (status == "unhealthy" && Number(row.restart_unhealthy) != 0) {
                const restarted = await dockerRequest({
                    method: "POST",
                    path: `/containers/${encodeURIComponent(name)}/restart`,
                    query: { t: AppData.ComputerStopTimeoutSeconds },
                });

                restarts++;
                error = restarted.ok
                    ? `Restarted: docker marked it unhealthy.`
                    : `Docker marked it unhealthy and couldn't restart it: ${restarted.message}`;
                status = restarted.ok ? "starting" : status;

                if (row.last_error != error) {
                    await logError({
                        title: `Container ${row.name} was unhealthy`,
                        category: "system",
                        error,
                        metadata: { custom_container_id: id },
                    }).catch(() => {});
                }
            }

            await record({ id, status, ip_address: state.ip_address, started_at: state.started_at, restart_count: restarts, error });
        } catch (error) {
            await record({ id, status: row.status || "unknown", error: error instanceof Error ? error.message : String(error) });
        }
    }
}

async function record({
    id,
    status,
    ip_address,
    started_at,
    restart_count,
    error = null,
}: {
    id: number;
    status: string;
    ip_address?: string | null;
    started_at?: number | null;
    restart_count?: number;
    error?: string | null;
}) {
    await BunSQLite.sql({
        sql: `UPDATE custom_containers SET status = ?, ip_address = ?, started_at = COALESCE(?, started_at),
            restart_count = COALESCE(?, restart_count), last_error = ?, checked_at = ? WHERE id = ?`,
        values: [status, ip_address ?? null, started_at || null, restart_count ?? null, error ? error.slice(0, 1000) : null, Date.now(), id],
    });
}
