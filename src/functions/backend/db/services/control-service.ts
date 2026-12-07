import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import assertServiceManager from "./assert-service-manager";
import grabService from "./grab-service";
import syncServices from "./sync-services";

type Params = {
    user_id: number | string;
    service_id: number | string;
    /**
     * `restart`: stop and start it now (it's turned on if it was off).
     * `stop`: turn it off and keep it off. `start`: turn it back on.
     * `delete`: stop it, forget its log and remove it.
     */
    action: "restart" | "stop" | "start" | "delete";
    /**
     * A bot acting from its own tools instead of a person in Settings: a
     * worker reaches only the services that run as it, the coordinator
     * (the super admin's) every one.
     */
    as_bot?: { bot_id: number | string; is_coordinator: boolean };
};

/**
 * Restarts, stops, starts or deletes a service, as someone who may
 * manage it (`assertServiceManager`) or a bot it runs as (`as_bot`),
 * and runs its computer's check at once. Returns it as it then stands (as it was, for a delete).
 */
export default async function controlService({ user_id, service_id, action, as_bot }: Params) {
    const service = await grabService({ service_id });

    if (as_bot) {
        if (!as_bot.is_coordinator && Number(service.bot_id) != Number(as_bot.bot_id)) {
            throw new AppError(`Service #${service.id} doesn't run as you, so you can't ${action} it.`);
        }
    } else {
        await assertServiceManager({ user_id, main_user: !service.bot_id || service.bot_kind == "coordinator" });
    }

    if (action == "delete") {
        await BunSQLite.sql({ sql: `UPDATE services SET enabled = 0 WHERE id = ?`, values: [service.id] });
        await syncServices({ computer_id: service.computer_id, forget_ids: [service.id] });
        await BunSQLite.sql({ sql: `DELETE FROM services WHERE id = ?`, values: [service.id] });

        return service;
    }

    await BunSQLite.sql({
        sql: `UPDATE services SET enabled = ?, updated_at = ? WHERE id = ?`,
        values: [action == "stop" ? 0 : 1, Date.now(), service.id],
    });

    await syncServices({
        computer_id: service.computer_id,
        restart_ids: action == "stop" ? [] : [service.id],
    });

    return await grabService({ service_id: service.id });
}
