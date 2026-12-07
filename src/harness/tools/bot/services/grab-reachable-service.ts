import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import grabService from "@/src/functions/backend/db/services/grab-service";
import AppError from "@/src/utils/app-error";

/**
 * A service on one of the bot's computers, or why not.
 */
export default async function grabReachableService({
    service_id,
    computers,
}: {
    service_id: number | string;
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
}) {
    const service = await grabService({ service_id }).catch(() => null);

    if (!service || !computers.some((computer) => Number(computer.id) == Number(service.computer_id))) {
        throw new AppError(`No service #${service_id} on your computers here (ids from list_services).`);
    }

    return service;
}
