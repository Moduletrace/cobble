import { z } from "zod";
import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import controlService from "@/src/functions/backend/db/services/control-service";
import type { HarnessTool } from "../../../types";
import describeServiceForBot from "./describe-service-for-bot";
import grabReachableService from "./grab-reachable-service";

type Action = "restart" | "stop" | "delete";

type Params = {
    action: Action;
    user_id: number | string;
    bot_id: number | string;
    is_coordinator?: boolean;
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
};

type Args = {
    service_id: number;
};

const Names: Record<Action, { name: string }> = {
    restart: { name: "restart_service" },
    stop: { name: "stop_service" },
    delete: { name: "delete_service" },
};

const Descriptions: Record<Action, string> = {
    restart:
        "Restart a service now (ids from list_services): its process is stopped and started again, and one that was turned off is turned back on. Use it after changing its files, or when it's stuck; read_service_log first to see why.",
    stop: "Stop a service and keep it stopped (ids from list_services): the app stops checking and restarting it until it is restarted. Its row and log stay.",
    delete:
        "Delete a service (ids from list_services): its process is stopped, its log deleted and it's gone from the list. Its files stay. Only when the user asked for it.",
};

/**
 * Restarts, stops or deletes a service that runs as the bot (the
 * coordinator: any), then reports how it stands.
 */
export default function controlServiceTool({ action, user_id, bot_id, is_coordinator, computers }: Params): HarnessTool<Args> {
    return {
        name: Names[action].name,
        description: `${Descriptions[action]} ${is_coordinator ? "You may do it to any service." : "Only a service that runs as you."}`,
        schema: z.object({ service_id: z.number().int().positive() }),
        run: async ({ args }) => {
            await grabReachableService({ service_id: args.service_id, computers });

            const service = await controlService({
                user_id,
                service_id: args.service_id,
                action,
                as_bot: { bot_id, is_coordinator: Boolean(is_coordinator) },
            });

            if (action == "delete") return `Service #${service.id} "${service.name}" was stopped and deleted. Its files stay.`;

            if (action == "stop") return `Stopped: ${describeServiceForBot({ service })}`;

            return service.status == "failed"
                ? `It didn't start again: ${describeServiceForBot({ service })}. Read its log with read_service_log.`
                : `Restarted: ${describeServiceForBot({ service })}`;
        },
    };
}
