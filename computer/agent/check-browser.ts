import openCdpConnection from "./open-cdp-connection";

export async function checkBrowser({ port }: { port: number }) {
    const client = await openCdpConnection({ port, timeout_ms: 3000 });
    try {
        await client.send({ method: "Target.getTargets" });
        return true;
    } finally {
        client.close();
    }
}
