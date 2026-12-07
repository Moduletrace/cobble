import { z } from "zod";
import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import readServiceLog from "@/src/functions/backend/db/services/read-service-log";
import type { HarnessTool } from "../../../types";
import describeServiceForBot from "./describe-service-for-bot";
import grabReachableService from "./grab-reachable-service";

type Params = {
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
};

type Args = {
    service_id: number;
    chars?: number;
};

/**
 * Reads the end of a service's log (env values hidden), with its state.
 */
export default function readServiceLogTool({ computers }: Params): HarnessTool<Args> {
    return {
        name: "read_service_log",
        description: `Read the end of a service's output (ids from list_services), each start marked, with its current state. Use it to find out why one crashed or is unhealthy before restarting it or proposing a change. Env values are hidden.`,
        schema: z.object({
            service_id: z.number().int().positive(),
            chars: z.number().int().min(500).max(AppData.ServiceLogTailChars).optional().describe(`How much of the end, at most ${AppData.ServiceLogTailChars} characters`),
        }),
        run: async ({ args }) => {
            await grabReachableService({ service_id: args.service_id, computers });

            const { service, log } = await readServiceLog({ service_id: args.service_id, chars: args.chars });

            return `${describeServiceForBot({ service })}\n\nLog (end):\n${log || "(empty)"}`;
        },
    };
}
