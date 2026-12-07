import { z } from "zod";
import controlCustomContainer from "@/src/functions/backend/db/custom-containers/control-custom-container";
import type { HarnessTool } from "../../../types";

type Action = "restart" | "stop";

type Args = { container_id: number };

const Names: Record<Action, { name: string }> = {
    restart: { name: "restart_container" },
    stop: { name: "stop_container" },
};

/**
 * The coordinator restarts or stops a custom container, as the super
 * admin whose run it is.
 */
export default function controlContainerTool({ action, user_id }: { action: Action; user_id: number | string }): HarnessTool<Args> {
    return {
        name: Names[action].name,
        description:
            action == "restart"
                ? `Restart a custom container (ids from list_containers): the same container is stopped and started, its files stay. One docker lost is set up again.`
                : `Stop a custom container and keep it stopped (ids from list_containers) until it's started again from Settings > Containers. Only when the user asked for it: computers and bots using it lose it.`,
        schema: z.object({ container_id: z.number().int().positive() }),
        run: async ({ args }) => await controlCustomContainer({ user_id, container_id: args.container_id, action }),
    };
}
