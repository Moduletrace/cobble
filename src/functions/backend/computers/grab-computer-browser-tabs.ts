import type { UnresponsiveTab } from "@/src/utils/unresponsive-tabs-note";
import type { ComputerApi } from "./computer-fetch";
import computerJson from "./computer-json";

type Params = {
    computer: ComputerApi;
    signal?: AbortSignal;
};

/**
 * The computer's open browser tabs that don't respond (`GET
 * /api/browser-tabs` on its agent). An agent older than the route answers
 * with an error, which callers treat as nothing to report.
 */
export default async function grabComputerBrowserTabs({ computer, signal }: Params): Promise<UnresponsiveTab[]> {
    const { unresponsive } = await computerJson<{ unresponsive: UnresponsiveTab[] }>({
        computer,
        path: "/api/browser-tabs",
        timeout_ms: 15_000,
        signal,
    });

    return unresponsive;
}
