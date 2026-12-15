import type { User } from "@/src/types";
import type { BUN_SQLITE_COBBLE_USER_TYPES } from "@/db/types/db";

export type WebSocketSession = {
    user: User;
    user_types: BUN_SQLITE_COBBLE_USER_TYPES[];
    /**
     * Set on a socket bridged to a computer, never on the app's own `/ws`.
     */
    proxy?: ComputerProxySession;
    /**
     * Set on a socket that is one SSH computer's terminal: a shell the
     * server opened, never the app's own `/ws`.
     */
    ssh_terminal?: SshTerminalSession;
    /**
     * Set on a socket that is one SSH computer's screen: its browser's
     * virtual display, bridged over SSH to the VNC socket there.
     */
    ssh_desktop?: SshDesktopSession;
};
/**
 * A websocket bridged to a computer (`computerProxySocket`): the address
 * on the computer and the headers to open it with. `upstream` and
 * `pending` are filled once it opens.
 */
export type SshTerminalSession = {
    computer_id: number;
};

export type SshDesktopSession = {
    computer_id: number;
};

export type ComputerProxySession = {
    url: string;
    headers: Record<string, string>;
    protocols: string[];
    upstream?: WebSocket;
    pending?: (string | Buffer)[];
};
