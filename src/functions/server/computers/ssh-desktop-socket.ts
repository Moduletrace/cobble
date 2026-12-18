import type { ServerWebSocket } from "bun";
import type { Client, ClientChannel } from "ssh2";
import { AppData } from "@/src/data/app-data";
import connectSsh from "@/src/functions/backend/computers/ssh/connect-ssh";
import ensureSshHome from "@/src/functions/backend/computers/ssh/ensure-ssh-home";
import grabComputerTarget from "@/src/functions/backend/db/computers/grab-computer-target";
import type { WebSocketSession } from "@/src/websocket/types";

type Live = {
    client?: Client;
    stream?: ClientChannel;
    /**
     * What the viewer sent before the stream opened.
     */
    pending: Buffer[];
    queued: number;
    paused: boolean;
    closed: boolean;
};

/**
 * The SSH connections behind open screen sockets (`ssh_desktop`).
 */
const live = new WeakMap<ServerWebSocket<WebSocketSession>, Live>();

function flush({ entry }: { entry: Live }) {
    while (entry.stream && !entry.closed && !entry.paused && entry.pending.length) {
        const chunk = entry.pending.shift()!;
        entry.queued -= chunk.length;
        entry.paused = !entry.stream.write(chunk);
    }
}

function end(ws: ServerWebSocket<WebSocketSession>, code?: number, reason?: string) {
    try {
        ws.close(code, reason?.slice(0, 120));
    } catch {}
}

/**
 * A screen socket (`/computers/<id>/ssh-desktop`): the RFB protocol between
 * noVNC in the page and the server's Xvnc, carried as binary frames over
 * one SSH connection to the VNC socket in the browser's folder
 * (`openssh_forwardOutStreamLocal`). The app only relays bytes; the screen
 * was started by `open-ssh-desktop` before the page connected. A viewer
 * that can't keep up pauses the stream until the socket drains.
 */
export const sshDesktopSocket = {
    async open(ws: ServerWebSocket<WebSocketSession>) {
        const computer_id = ws.data.ssh_desktop?.computer_id;
        const entry: Live = { pending: [], queued: 0, paused: false, closed: false };

        const started = Date.now();
        live.set(ws, entry);

        if (!computer_id) return end(ws, 4400, "No computer for this screen.");

        try {
            const target = await grabComputerTarget({ computer_id });

            if (!target?.ready || target.connection != "ssh") {
                return end(ws, 4404, "This computer is not reachable over SSH.");
            }

            if (target.browser_state != "ready") {
                return end(ws, 4404, "This server has no browser set up.");
            }

            const computer = { ssh: target.ssh, computer_id };
            const home = await ensureSshHome({ computer });
            const client = await connectSsh({ computer });

            entry.client = client;

            if (entry.closed) {
                client.end();
                return;
            }

            client.on("close", () => end(ws));

            client.openssh_forwardOutStreamLocal(`${home}/${AppData.SshBrowserDir}/vnc.sock`, (error, stream) => {
                if (error || entry.closed) {
                    stream?.destroy();
                    return end(ws, 4502, error ? `The screen didn't answer: ${error.message}` : undefined);
                }

                entry.stream = stream;

                stream.on("data", (chunk: Buffer) => {
                    if (ws.send(chunk) == -1) stream.pause();
                });
                stream.on("close", () => end(ws));

                console.info("SSH screen connected", { computer_id, duration_ms: Date.now() - started });
                stream.on("error", () => end(ws, 4502, "Screen connection failed"));
                stream.on("drain", () => {
                    entry.paused = false;
                    flush({ entry });
                });
                flush({ entry });
            });
        } catch (error: any) {
            end(ws, 4502, error?.message || "The SSH connection failed.");
        }
    },

    message(ws: ServerWebSocket<WebSocketSession>, message: string | Buffer) {
        const entry = live.get(ws);

        if (!entry) return;

        const chunk = typeof message == "string" ? Buffer.from(message) : message;

        if (entry.queued + chunk.length > 1024 * 1024 || entry.pending.length >= 1024) {
            return end(ws, 1009, "Screen input buffer full");
        }
        entry.pending.push(chunk);
        entry.queued += chunk.length;
        flush({ entry });
    },

    drain(ws: ServerWebSocket<WebSocketSession>) {
        live.get(ws)?.stream?.resume();
    },

    close(ws: ServerWebSocket<WebSocketSession>) {
        const entry = live.get(ws);

        live.delete(ws);

        if (!entry) return;

        entry.closed = true;

        try {
            entry.stream?.destroy();
        } catch {}

        try {
            entry.client?.end();
        } catch {
            try {
                entry.client?.destroy();
            } catch {}
        }
    },
};
