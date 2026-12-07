import { z } from "zod";
import grabCustomContainers from "@/src/functions/backend/db/custom-containers/grab-custom-containers";
import type { HarnessTool } from "../../../types";
import describeContainerForBot from "./describe-container-for-bot";

/**
 * Lists the install's custom containers and where computers reach them.
 */
export default function listContainersTool({ is_coordinator }: { is_coordinator?: boolean }): HarnessTool<Record<string, never>> {
    return {
        name: "list_containers",
        description: `List the install's custom containers: docker images (a database, a cache, an app) running beside the computers on the app's network. Each is reached from any computer at its hostname:port (its address), so connect to it from your computer by that address rather than installing your own copy. Shows the env keys it has, never their values: ask the user for credentials through request_secret if you need them. ${
            is_coordinator
                ? "You can read its log, restart or stop one, wait for one to come up with wait_for_container, propose a new one or a change with propose_container, and propose deleting one with propose_delete_container."
                : "Only the super admin manages them; tell the user if one is down."
        }`,
        schema: z.object({}),
        run: async () => {
            const containers = await grabCustomContainers();

            if (!containers.length) return `No custom containers on this install.`;

            return containers.map((container) => describeContainerForBot({ container })).join("\n");
        },
    };
}
