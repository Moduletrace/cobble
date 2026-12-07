import { z } from "zod";
import readCustomContainerLog from "@/src/functions/backend/db/custom-containers/read-custom-container-log";
import type { HarnessTool } from "../../../types";

type Args = { container_id: number; part?: "all" | "build" | "container" };

/**
 * The coordinator reads the end of a custom container's log.
 */
export default function readContainerLogTool(): HarnessTool<Args> {
    return {
        name: "read_container_log",
        description: `Read a custom container's log (ids from list_containers), with docker's timestamps, its env values hidden. part "build" gives the whole output of its last Dockerfile build, every step and the exact error, which is what to read before proposing a fixed Dockerfile; "container" only what the running container printed; "all" (default) both. Use it to find out why one failed, is down or is unhealthy before changing or restarting it.`,
        schema: z.object({
            container_id: z.number().int().positive(),
            part: z.enum(["all", "build", "container"]).optional(),
        }),
        run: async ({ args }) => {
            const { log } = await readCustomContainerLog({ container_id: args.container_id, part: args.part });

            return log || "(empty log)";
        },
    };
}
