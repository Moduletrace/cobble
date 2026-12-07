import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS, BunSQLiteTables } from "@/db/types/db";
import type { CustomContainerData } from "@/src/schemas/custom-container-schema";
import { customContainerConfigVersion } from "@/src/utils/custom-container-config";
import checkCustomContainerData from "./check-custom-container-data";
import controlCustomContainer from "./control-custom-container";
import { grabCustomContainer } from "./grab-custom-containers";
import provisionCustomContainer from "./provision-custom-container";
import resolveContainerEnv from "./resolve-container-env";

type Params = {
    user_id: number | string;
    data: CustomContainerData;
    /** The one it changes; none for a new one. */
    container_id?: number | string | null;
};

/**
 * Makes or changes a custom container (`checkCustomContainerData` first;
 * its env stored as references to Settings > Environment). A new one, or a change to what its container
 * is made from, is set up again in the background
 * (`provisionCustomContainer`); a change of name, description or the
 * app's own unhealthy restart only saves; turning it on or off starts or
 * stops it. Returns its id and whether it is being set up.
 */
export default async function saveCustomContainer({ user_id, data, container_id }: Params) {
    const checked = await checkCustomContainerData({ user_id, data, container_id });
    const fields = {
        name: checked.name,
        slug: checked.slug,
        description: checked.description || "",
        source: checked.source,
        image: checked.image,
        dockerfile: checked.dockerfile,
        command: checked.command || "",
        env: JSON.stringify(checked.env),
        port: checked.port ? Number(checked.port) : null,
        volumes: JSON.stringify(checked.volumes),
        published_ports: JSON.stringify(checked.published_ports),
        restart_policy: checked.restart_policy,
        health_command: checked.health_command || "",
        health_interval_seconds: checked.health_interval_seconds,
        health_retries: checked.health_retries,
        restart_unhealthy: (checked.restart_unhealthy ? 1 : 0) as 0 | 1,
        cpus: checked.cpus,
        memory_mb: checked.memory_mb,
        enabled: (checked.enabled ? 1 : 0) as 0 | 1,
    };

    if (!container_id) {
        const res = await BunSQLite.insert<BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS, (typeof BunSQLiteTables)[number]>({
            table: "custom_containers",
            data: [
                {
                    ...fields,
                    port: fields.port ?? undefined,
                    user_id: Number(user_id),
                    status: "creating",
                    restart_count: 0,
                },
            ],
        });
        const id = Number(res.singleRes?.id || res.postInsertReturn?.insertId);

        if (!res.success || !id) throw new Error(`Couldn't save the container: ${res.msg}`);

        provisionCustomContainer({ container_id: id });

        return { id, provisioning: true };
    }

    const current = await grabCustomContainer({ container_id });
    const { env } = await resolveContainerEnv({ refs: checked.env });
    const rebuild = current.row.config_version != customContainerConfigVersion({ data: checked, env }) || current.view.status == "failed" || current.view.status == "missing";
    const entries = Object.entries(fields);

    await BunSQLite.sql({
        sql: `UPDATE custom_containers SET ${entries.map(([key]) => `${key} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
        values: [...entries.map(([, value]) => value as string | number | null), Date.now(), Number(container_id)],
    });

    if (rebuild) {
        provisionCustomContainer({ container_id });
        return { id: Number(container_id), provisioning: true };
    }

    if (current.view.enabled != checked.enabled) {
        await controlCustomContainer({ user_id, container_id, action: checked.enabled ? "start" : "stop" });
    }

    return { id: Number(container_id), provisioning: false };
}
