import { describe, expect, test } from "bun:test";
import net from "node:net";
import forwardSshPort, { type SshForwarder } from "./forward-ssh-port";

/**
 * Stands in for ssh2: each channel is a plain connection to the port on
 * this machine, which is what the server's `forwardOut` gives.
 */
function fakeClient(): SshForwarder & { opened: number[] } {
    const opened: number[] = [];

    return {
        opened,
        forwardOut: (_src_ip, _src_port, dst_ip, dst_port, callback) => {
            opened.push(dst_port);
            const channel = net.connect(dst_port, dst_ip, () => callback(undefined, channel));
        },
    };
}

describe("forwardSshPort", () => {
    test("carries an HTTP request to the remote port and back", async () => {
        const remote = Bun.serve({
            port: 0,
            hostname: "127.0.0.1",
            fetch: (req) => new Response(`host=${req.headers.get("host")}`),
        });
        const client = fakeClient();
        const forward = await forwardSshPort({ client, remote_port: remote.port! });

        try {
            const headers = new Headers({ host: `127.0.0.1:${remote.port}` });
            const response = await fetch(`http://127.0.0.1:${forward.port}/mcp`, { headers });

            expect(await response.text()).toBe(`host=127.0.0.1:${remote.port}`);
            expect(client.opened).toEqual([remote.port!]);
            expect(forward.port).not.toBe(remote.port);
        } finally {
            await forward.close();
            remote.stop(true);
        }
    });

    test("passes the server's close back to the local client", async () => {
        const remote = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("bye") });
        const forward = await forwardSshPort({ client: fakeClient(), remote_port: remote.port! });

        try {
            const reply = await new Promise<string>((resolve, reject) => {
                const socket = net.connect(forward.port, "127.0.0.1", () =>
                    socket.write("GET / HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n"),
                );
                let data = "";
                socket.on("data", (chunk) => (data += chunk));
                socket.on("close", () => resolve(data));
                socket.on("error", reject);
            });

            expect(reply.startsWith("HTTP/1.1 200")).toBe(true);
            expect(reply.endsWith("bye")).toBe(true);
        } finally {
            await forward.close();
            remote.stop(true);
        }
    });

    test("drops the connection when the server refuses the channel", async () => {
        const forward = await forwardSshPort({
            client: { forwardOut: (_a, _b, _c, _d, callback) => callback(new Error("refused"), undefined as never) },
            remote_port: 1,
        });

        try {
            await expect(fetch(`http://127.0.0.1:${forward.port}/`)).rejects.toThrow();
        } finally {
            await forward.close();
        }
    });
});
