import net from "node:net";
import type { Duplex } from "node:stream";

/**
 * What the tunnel needs of an ssh2 `Client`: a channel to a port on the
 * server, as if connected from the server itself.
 */
export type SshForwarder = {
    forwardOut: (
        src_ip: string,
        src_port: number,
        dst_ip: string,
        dst_port: number,
        callback: (error: Error | undefined, channel: Duplex) => void,
    ) => unknown;
};

type Params = {
    client: SshForwarder;
    /**
     * The port on the server's loopback to reach.
     */
    remote_port: number;
};

export type SshPortForward = {
    /**
     * Where this process reaches it: `127.0.0.1` and a free port.
     */
    port: number;
    close: () => Promise<void>;
};

/**
 * Listens on a free loopback port here and carries every connection to it
 * over the SSH connection to `remote_port` on the server's own loopback,
 * so a service listening only there is reached without opening any port
 * on the server. Closing stops listening and drops open connections; the
 * SSH client is the caller's to end.
 */
export default async function forwardSshPort({ client, remote_port }: Params): Promise<SshPortForward> {
    const sockets = new Set<net.Socket>();

    const server = net.createServer((socket) => {
        sockets.add(socket);

        /**
         * What the local side sends before the SSH channel opens: some Bun
         * versions drop it otherwise (a paused socket doesn't hold it, and
         * a pipe set up later misses it), and a fetch writes its request
         * the moment it connects.
         */
        const pending: Buffer[] = [];
        let channel: Duplex | null = null;
        let local_ended = false;
        let closed = false;

        const end = () => {
            if (closed) return;
            closed = true;
            sockets.delete(socket);
            socket.destroy();
            channel?.destroy();
        };

        socket.on("data", (chunk: Buffer) => (channel ? channel.write(chunk) : pending.push(chunk)));
        socket.on("end", () => {
            local_ended = true;
            channel?.end();
        });
        socket.on("error", end);
        socket.on("close", end);

        try {
            client.forwardOut("127.0.0.1", 0, "127.0.0.1", remote_port, (error, opened) => {
                if (error || !opened || closed) {
                    opened?.destroy();
                    end();
                    return;
                }

                channel = opened;

                for (const chunk of pending.splice(0)) opened.write(chunk);
                if (local_ended) opened.end();

                opened.on("data", (chunk: Buffer) => socket.write(chunk));
                opened.on("end", () => socket.end());
                opened.on("error", end);
                opened.on("close", end);
            });
        } catch {
            end();
        }
    });

    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            server.off("error", reject);
            resolve();
        });
    });

    const address = server.address();
    const port = typeof address == "object" && address ? address.port : 0;

    return {
        port,
        close: () =>
            new Promise<void>((resolve) => {
                for (const socket of sockets) socket.destroy();
                server.close(() => resolve());
            }),
    };
}
