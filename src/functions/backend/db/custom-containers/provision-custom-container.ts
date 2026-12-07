import { mkdir } from "node:fs/promises";
import path from "node:path";
import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONTAINERS, BunSQLiteTables } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import dockerRequest from "@/src/functions/backend/docker/docker-request";
import ensureDockerNetwork from "@/src/functions/backend/docker/ensure-docker-network";
import inspectCustomContainer from "@/src/functions/backend/docker/inspect-custom-container";
import buildDockerImage from "@/src/functions/backend/docker/build-docker-image";
import pullDockerImage from "@/src/functions/backend/docker/pull-docker-image";
import removeDockerContainer from "@/src/functions/backend/docker/remove-docker-container";
import resolveHostPath from "@/src/functions/backend/docker/resolve-host-path";
import { logError } from "@/src/functions/backend/logger";
import customContainerConfig, { customContainerConfigVersion, customContainerImage, customContainerName } from "@/src/utils/custom-container-config";
import grabDirNames from "@/src/utils/grab-dir-names";
import customContainerStatus from "./custom-container-status";
import { grabCustomContainer } from "./grab-custom-containers";
import removeOldContainerImages from "./remove-old-container-images";
import resolveContainerEnv from "./resolve-container-env";

/**
 * Containers being set up right now, so a cron check never starts a
 * second setup of the same one.
 */
export const ProvisioningContainers = new Set<number>();

type Params = {
    container_id: number | string;
    /**
     * Pull the image again even when docker has it, or build a Dockerfile
     * again from nothing (Recreate).
     */
    pull?: boolean;
};

/**
 * Makes a custom container from its row: its env read from Settings >
 * Environment, its data folders, the image (pulled when docker lacks it,
 * or built from its Dockerfile, the build's output kept on the row), the
 * old container removed, then the new
 * one created on the network (`customContainerConfig`) and started unless
 * it is turned off. Records its docker state on the row and in
 * `containers`. Never throws: a setup that fails is `failed` with why.
 * Runs in the background (a pull can take minutes).
 */
export default async function provisionCustomContainer({ container_id, pull }: Params) {
    const id = Number(container_id);

    if (ProvisioningContainers.has(id)) return;

    ProvisioningContainers.add(id);

    try {
        const { data, row } = await grabCustomContainer({ container_id: id });

        await BunSQLite.sql({
            sql: `UPDATE custom_containers SET status = 'creating', last_error = NULL, checked_at = ? WHERE id = ?`,
            values: [Date.now(), id],
        });

        try {
            const network = await ensureDockerNetwork();
            const { DATA_DIR } = grabDirNames();
            const local_dir = path.join(DATA_DIR, AppData.CustomContainerDataDir, String(id));

            await mkdir(local_dir, { recursive: true });

            for (const volume of data.volumes) {
                await mkdir(path.join(local_dir, volume.name), { recursive: true });
            }

            const host_data_dir = await resolveHostPath({ local_path: local_dir });

            const { env, missing } = await resolveContainerEnv({ refs: data.env });

            if (missing.length) {
                throw new Error(`Set ${missing.join(", ")} in Settings > Environment (general): its env is read from there.`);
            }

            const image = customContainerImage({ data });

            if (data.source == "dockerfile") {
                const present = await dockerRequest({ path: `/images/${encodeURIComponent(image)}/json` });

                if (!present.ok || pull) {
                    await BunSQLite.sql({ sql: `UPDATE custom_containers SET status = 'building' WHERE id = ?`, values: [id] });

                    try {
                        const output = await buildDockerImage({ tag: image, dockerfile: data.dockerfile, fresh: pull });

                        await BunSQLite.sql({ sql: `UPDATE custom_containers SET build_log = ? WHERE id = ?`, values: [output, id] });
                    } catch (error) {
                        const log = (error as { build_log?: string }).build_log || "";

                        await BunSQLite.sql({ sql: `UPDATE custom_containers SET build_log = ? WHERE id = ?`, values: [log, id] });
                        throw error;
                    }
                }
            } else {
                await pullDockerImage({ image, force: pull });
            }

            const name = customContainerName({ slug: data.slug });
            const previous = row.container_id
                ? (
                      await BunSQLite.sql<BUN_SQLITE_COBBLE_CONTAINERS>({
                          sql: `SELECT * FROM containers WHERE id = ?`,
                          values: [Number(row.container_id)],
                      })
                  ).payload?.[0]
                : null;

            if (previous?.docker_id) await removeDockerContainer({ container: previous.docker_id }).catch(() => {});
            if (previous?.name && previous.name != name) await removeDockerContainer({ container: previous.name }).catch(() => {});

            await removeDockerContainer({ container: name });

            const created = await dockerRequest<{ Id: string }>({
                method: "POST",
                path: `/containers/create`,
                query: { name },
                body: customContainerConfig({ id, data, env, network, host_data_dir }),
            });

            if (!created.ok || !created.data?.Id) throw new Error(`Docker couldn't create it: ${created.message}`);

            if (data.enabled) {
                const started = await dockerRequest({ method: "POST", path: `/containers/${created.data.Id}/start` });

                if (!started.ok && started.status != 304) throw new Error(`Docker couldn't start it: ${started.message}`);
            }

            const state = await inspectCustomContainer({ container: created.data.Id });
            const status = data.enabled ? customContainerStatus({ state }) : "stopped";
            const now = Date.now();
            const record = {
                name,
                docker_id: created.data.Id,
                purpose: "custom" as const,
                image,
                network,
                hostname: data.slug,
                ip_address: state?.ip_address || undefined,
                port: data.port || undefined,
                status: (status == "missing" || status == "stopped" ? "exited" : status) as BUN_SQLITE_COBBLE_CONTAINERS["status"],
                last_seen_at: now,
            };

            let record_id = previous?.id ? Number(previous.id) : 0;

            if (record_id) {
                const entries = Object.entries(record);

                await BunSQLite.sql({
                    sql: `UPDATE containers SET ${entries.map(([key]) => `${key} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
                    values: [...entries.map(([, value]) => (value ?? null) as string | number | null), now, record_id],
                });
            } else {
                await BunSQLite.sql({ sql: `DELETE FROM containers WHERE name = ?`, values: [name] });

                const inserted = await BunSQLite.insert<BUN_SQLITE_COBBLE_CONTAINERS, (typeof BunSQLiteTables)[number]>({
                    table: "containers",
                    data: [record],
                });

                record_id = Number(inserted.singleRes?.id || inserted.postInsertReturn?.insertId) || 0;
            }

            await BunSQLite.sql({
                sql: `UPDATE custom_containers SET container_id = ?, status = ?, ip_address = ?, started_at = ?, restart_count = 0,
                    config_version = ?, last_error = ?, checked_at = ? WHERE id = ?`,
                values: [
                    record_id || null,
                    status,
                    state?.ip_address || null,
                    state?.started_at || null,
                    customContainerConfigVersion({ data, env }),
                    state?.error || null,
                    now,
                    id,
                ],
            });
            if (data.source == "dockerfile") await removeOldContainerImages({ slug: data.slug, keep: image });
        } catch (error) {
            const message = (error instanceof Error ? error.message : String(error)).slice(0, 1000);

            await BunSQLite.sql({
                sql: `UPDATE custom_containers SET status = 'failed', last_error = ?, checked_at = ? WHERE id = ?`,
                values: [message, Date.now(), id],
            });

            await logError({
                title: `Container ${data.name} couldn't be set up`,
                category: "system",
                error: message,
                metadata: { custom_container_id: id },
            }).catch(() => {});
        }
    } catch {
        /** The row is gone: nothing to set up. */
    } finally {
        ProvisioningContainers.delete(id);
    }
}
