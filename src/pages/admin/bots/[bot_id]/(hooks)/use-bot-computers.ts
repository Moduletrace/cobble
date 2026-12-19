import { useState } from "react";
import useServerEvent from "@/src/hooks/use-server-event";
import type { BotUpdatedData, ComputerWithStatus } from "@/src/types";
import type { ComputerViewMode } from "@/src/dict/computer-dict";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import setBotComputer from "../(functions)/set-bot-computer";

/**
 * The computer open in the viewer, in which mode (a take-over names one;
 * otherwise it opens where it was last viewed), and whether the bot asked
 * the user to take it over (the viewer then offers to hand it back).
 */
export type ComputerViewing = {
    computer_id: number;
    mode?: ComputerViewMode;
    take_over?: boolean;
};

type ComputerChange = {
    action: "set" | "add" | "remove";
    computer_id: number;
};

export type BotComputers = {
    /**
     * The bot's computers, the one it's on first.
     */
    computers: ComputerWithStatus[];
    /**
     * The computer being switched to, while the switch runs.
     */
    switching_id?: number;
    changing?: ComputerChange;
    changeAccess: (params: { action: "add" | "remove"; computer_id: number }) => Promise<void>;
    error?: string;
    switchComputer: (params: { computer_id: number }) => Promise<void>;
    viewing?: ComputerViewing;
    openComputer: (params: ComputerViewing) => void;
    closeComputer: () => void;
};

type Params = {
    bot_id: number;
    /**
     * In a workspace, switching changes the workspace's default computer.
     */
    workspace_id?: number | null;
    computers: ComputerWithStatus[];
};

/**
 * Keeps the open bot's computers and switches the one it's on, in place:
 * no reload, the list comes back reordered. A switch made in another tab
 * arrives as `server:bot-updated` with the bot's `computer_id`. Also holds
 * the computer open in the viewer (`ComputerViewerModal`).
 */
export default function useBotComputers({ bot_id, workspace_id, computers: initial }: Params): BotComputers {
    const [computers, setComputers] = useState(initial);
    const [changing, setChanging] = useState<ComputerChange>();
    const [error, setError] = useState<string>();
    const [viewing, setViewing] = useState<ComputerViewing>();

    useServerEvent({
        event: "server:bot-updated",
        onData: (data: BotUpdatedData) => {
            const computer_id = data.computer_id;

            if (data.id != bot_id || !computer_id) return;

            setComputers((prev) => {
                const picked = prev.find((c) => c.id == computer_id);

                return !picked || prev[0]?.id == computer_id
                    ? prev
                    : [picked, ...prev.filter((c) => c.id != computer_id)];
            });
        },
    });

    const change = async ({ action, computer_id }: ComputerChange) => {
        if (changing || (action == "set" && computers[0]?.id == computer_id)) return;

        setChanging({ action, computer_id });
        setError(undefined);

        const res = await (action == "set"
            ? setBotComputer({ bot_id, computer_id, workspace_id })
            : postAdminApi<ComputerWithStatus>({
                  path: `${workspace_id ? "workspaces" : "bots"}/${action}-computer`,
                  body: workspace_id ? { workspace_id, computer_id } : { bot_id, computer_id },
              })
        ).catch(() => null);

        // Removing the last grant returns an empty list. A workspace grant
        // can also keep a computer on the list after direct access is removed.
        if (res?.success && res.payload) {
            setComputers(res.payload);
        } else {
            setError(res?.msg || "Couldn't update computers.");
        }

        setChanging(undefined);
    };

    return {
        computers,
        changing,
        switching_id: changing?.action == "set" ? changing.computer_id : undefined,
        error,
        switchComputer: ({ computer_id }) => change({ action: "set", computer_id }),
        changeAccess: change,
        viewing,
        openComputer: (params) => setViewing(params),
        closeComputer: () => setViewing(undefined),
    };
}
