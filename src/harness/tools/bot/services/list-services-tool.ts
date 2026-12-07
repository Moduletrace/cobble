import { z } from "zod";
import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import grabServices from "@/src/functions/backend/db/services/grab-services";
import type { HarnessTool } from "../../../types";
import describeServiceForBot from "./describe-service-for-bot";

type Params = {
    bot_id: number | string;
    is_coordinator?: boolean;
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
};

type Args = {
    computer_id?: number;
    service_id?: number;
};

/**
 * Lists the services on the bot's computers with their state as the
 * last check (every minute) saw it, its own marked.
 */
export default function listServicesTool({ bot_id, is_coordinator, computers }: Params): HarnessTool<Args> {
    const ids = computers.filter((computer) => computer.connection != "ssh").map((computer) => Number(computer.id));

    return {
        name: "list_services",
        description: `List the services on your computers: processes the app keeps running (a web server, a worker, a bridge), each with its state from the last check (every minute), where and as whom it runs, its command, the address other containers reach it at (computer hostname:port), and its last error. Ids from here for read_service_log${is_coordinator ? ", restart_service, stop_service and propose_delete_service (any of them)" : ", and for restart_service, stop_service and propose_delete_service on the ones marked yours"}. This is the app's record: check it before saying whether something runs, and before proposing a service that may already exist.`,
        schema: z.object({
            computer_id: z.number().int().positive().optional().describe("Only this computer's"),
            service_id: z.number().int().positive().optional().describe("Only this one"),
        }),
        run: async ({ args }) => {
            const wanted = args.computer_id ? ids.filter((id) => id == args.computer_id) : ids;

            if (!wanted.length) return args.computer_id ? `Computer ${args.computer_id} isn't one of yours here, or isn't a Docker computer.` : `You have no Docker computer here, so no services.`;

            const services = (await grabServices({ computer_ids: wanted })).filter((service) => !args.service_id || service.id == args.service_id);

            if (!services.length) return args.service_id ? `No service #${args.service_id} on your computers.` : `No services on your computers.`;

            return services
                .map((service) => `${describeServiceForBot({ service })}${Number(service.bot_id) == Number(bot_id) ? " (yours)" : ""}`)
                .join("\n");
        },
    };
}
