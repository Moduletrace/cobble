import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_SERVICES, BunSQLiteTables } from "@/db/types/db";
import type { ServiceData } from "@/src/schemas/service-schema";
import checkServiceData from "./check-service-data";
import grabService from "./grab-service";
import syncServices from "./sync-services";

type Params = {
    user_id: number | string;
    data: ServiceData;
    /** The service it changes; none for a new one. */
    service_id?: number | string | null;
};

/**
 * Makes or changes a service (`checkServiceData` first) and runs its
 * computer's check at once, so it starts, restarts with what changed, or
 * stops. A service moved to another computer, bot or place is stopped
 * where it was first. Returns it as it now stands.
 */
export default async function saveService({ user_id, data, service_id }: Params) {
    const current = service_id ? await grabService({ service_id }) : null;

    /**
     * Whoever changes it must be able to manage it where it is now too, so
     * an admin can't move a main-user service onto a bot to take it over.
     */
    if (current) {
        await checkServiceData({
            user_id,
            data: { ...data, computer_id: current.computer_id, bot_id: current.bot_id, workspace_id: current.workspace_id },
            service_id,
        });
    }

    await checkServiceData({ user_id, data, service_id });

    const fields = {
        name: data.name,
        description: data.description || "",
        computer_id: Number(data.computer_id),
        bot_id: data.bot_id ? Number(data.bot_id) : null,
        workspace_id: data.bot_id && data.workspace_id ? Number(data.workspace_id) : null,
        command: data.command,
        dir: data.dir || "",
        port: data.port ? Number(data.port) : null,
        health_check: data.health_check,
        health_target: data.health_target || "",
        health_timeout_seconds: data.health_timeout_seconds,
        health_failures: data.health_failures,
        restart_policy: data.restart_policy,
        enabled: (data.enabled ? 1 : 0) as 0 | 1,
    };

    if (!current) {
        const res = await BunSQLite.insert<BUN_SQLITE_COBBLE_SERVICES, (typeof BunSQLiteTables)[number]>({
            table: "services",
            data: [{ ...fields, bot_id: fields.bot_id ?? undefined, workspace_id: fields.workspace_id ?? undefined, port: fields.port ?? undefined, user_id: Number(user_id), status: "unknown", restart_count: 0 }],
        });
        const id = Number(res.singleRes?.id || res.postInsertReturn?.insertId);

        if (!res.success || !id) throw new Error(`Couldn't save the service: ${res.msg}`);

        await syncServices({ computer_id: fields.computer_id });

        return await grabService({ service_id: id });
    }

    const moved =
        current.computer_id != fields.computer_id ||
        (current.bot_id || null) != fields.bot_id ||
        (current.workspace_id || null) != fields.workspace_id;

    if (moved && current.enabled) {
        await BunSQLite.sql({ sql: `UPDATE services SET enabled = 0 WHERE id = ?`, values: [current.id] });
        await syncServices({ computer_id: current.computer_id });
    }

    const entries = Object.entries(fields);

    await BunSQLite.sql({
        sql: `UPDATE services SET ${entries.map(([key]) => `${key} = ?`).join(", ")}, restart_count = 0, updated_at = ? WHERE id = ?`,
        values: [...entries.map(([, value]) => value as string | number | null), Date.now(), current.id],
    });

    await syncServices({ computer_id: fields.computer_id });

    return await grabService({ service_id: current.id });
}
