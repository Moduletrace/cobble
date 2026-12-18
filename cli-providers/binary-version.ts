import type { Provider } from "../packages/cli-provider-protocol";
import { drivers } from "./drivers";

// Binaries are fixed in the companion image. Never cache login state.
const versions = new Map<Provider, Promise<string>>();
export default async function binaryVersion({ provider, env }: { provider: Provider; env: Record<string, string | undefined> }) {
    const pending = versions.get(provider);
    if (pending) return pending;
    const probe = async () => {
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                const child = Bun.spawn([drivers[provider].binary, "--version"], {
                    stdout: "pipe", stderr: "ignore", timeout: 10000, killSignal: "SIGKILL", env,
                });
                const output = await new Response(child.stdout).text();
                const version = output.match(/\d+\.\d+\.\d+/)?.[0];
                if (await child.exited === 0 && version) return version;
            } catch { /* Retry cold startup once. */ }
        }
        return "";
    };
    const check = probe();
    versions.set(provider, check);
    const value = await check;
    if (!value) versions.delete(provider);
    return value;
}
