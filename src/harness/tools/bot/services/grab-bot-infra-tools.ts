import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import type { HarnessTool } from "../../../types";
import controlContainerTool from "../containers/control-container-tool";
import listContainersTool from "../containers/list-containers-tool";
import proposeContainerTool from "../containers/propose-container-tool";
import readContainerLogTool from "../containers/read-container-log-tool";
import waitForContainerTool from "../containers/wait-for-container-tool";
import controlServiceTool from "./control-service-tool";
import listServicesTool from "./list-services-tool";
import proposeDeleteTool from "./propose-delete-tool";
import proposeServiceTool from "./propose-service-tool";
import readServiceLogTool from "./read-service-log-tool";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    session_id?: number | string;
    workspace_id?: number | string | null;
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
    is_coordinator?: boolean;
    /** A hook call runs on someone else's words: it only reads. */
    hooked?: boolean;
    /** Only a chat reply proposes: someone is there to confirm. */
    onPropose?: (params: { ref: string }) => void;
};

/**
 * A bot's tools for services and custom containers. Every run lists both
 * and reads its services' logs; restarting, stopping and deleting reach
 * the services that run as it (the coordinator: all, plus restarting and
 * stopping containers); making, changing or deleting one is a proposal
 * the user confirms from a card.
 */
export default function grabBotInfraTools({ user_id, bot_id, session_id, workspace_id, computers, is_coordinator, hooked, onPropose }: Params): HarnessTool[] {
    const docker = computers.filter((computer) => computer.connection != "ssh");
    const tools: HarnessTool[] = [listContainersTool({ is_coordinator })];

    if (docker.length) {
        tools.push(listServicesTool({ bot_id, is_coordinator, computers: docker }), readServiceLogTool({ computers: docker }));

        if (!hooked) {
            for (const action of ["restart", "stop"] as const) {
                tools.push(controlServiceTool({ action, user_id, bot_id, is_coordinator, computers: docker }));
            }
        }
    }

    if (is_coordinator && !hooked) {
        tools.push(readContainerLogTool(), waitForContainerTool(), controlContainerTool({ action: "restart", user_id }), controlContainerTool({ action: "stop", user_id }));
    }

    if (session_id && onPropose && !hooked) {
        if (docker.length) {
            tools.push(
                proposeServiceTool({ user_id, bot_id, session_id, workspace_id, computers: docker, is_coordinator, onPropose }),
                proposeDeleteTool({ kind: "service", user_id, bot_id, session_id, workspace_id, is_coordinator, onPropose }),
            );
        }

        if (is_coordinator) {
            tools.push(
                proposeContainerTool({ user_id, bot_id, session_id, workspace_id, onPropose }),
                proposeDeleteTool({ kind: "container", user_id, bot_id, session_id, workspace_id, is_coordinator, onPropose }),
            );
        }
    }

    return tools;
}
