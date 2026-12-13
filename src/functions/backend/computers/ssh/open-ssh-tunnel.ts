import type { SshTarget } from "@/src/functions/backend/db/computers/grab-computer-target";
import connectSsh from "./connect-ssh";
import forwardSshPort from "./forward-ssh-port";

type Params = {
    computer: {
        ssh: SshTarget;
        computer_id?: number;
    };
    /**
     * The port on the server's loopback to reach.
     */
    remote_port: number;
    signal?: AbortSignal;
};

export type SshTunnel = {
    /**
     * `http://127.0.0.1:<local port>`, reaching the server's port.
     */
    base_url: string;
    close: () => Promise<void>;
};

/**
 * One SSH connection kept open for a run, carrying a loopback port here to
 * `remote_port` on the server (`forwardSshPort`). Close it when the run
 * ends: it ends the listener and the SSH connection.
 */
export default async function openSshTunnel({ computer, remote_port, signal }: Params): Promise<SshTunnel> {
    const client = await connectSsh({ computer, signal });

    try {
        const forward = await forwardSshPort({ client, remote_port });

        return {
            base_url: `http://127.0.0.1:${forward.port}`,
            close: async () => {
                await forward.close().catch(() => {});
                try {
                    client.end();
                } catch {
                    try {
                        client.destroy();
                    } catch {}
                }
            },
        };
    } catch (error) {
        client.destroy();
        throw error;
    }
}
