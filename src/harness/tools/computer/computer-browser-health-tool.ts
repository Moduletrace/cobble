import { z } from "zod";
import computerFetch, { type ComputerApi } from "@/src/functions/backend/computers/computer-fetch";
import type { HarnessTool } from "../../types";

const health = z.object({ browser: z.boolean(), mcp: z.boolean() });

export default function computerBrowserHealthTool(computer: ComputerApi): HarnessTool {
    return {
        name: "computer_browser_health",
        description: "Check Chrome and Playwright MCP from inside this computer. Use browser_tabs with action list to verify end-to-end access.",
        schema: z.object({}),
        run: async ({ signal }) => JSON.stringify(await readBrowserHealth(computer, signal)),
    };
}

export async function readBrowserHealth(computer: ComputerApi, signal?: AbortSignal) {
    const response = await computerFetch({ computer, path: "/health", timeout_ms: 5000, signal });
    // A degraded response still includes both probe results.
    if (response.status === 200 || response.status === 503) {
        const result = health.safeParse(await response.json().catch(() => null));
        if (result.success) return result.data;
    }
    throw new Error("Browser health unavailable. Chrome and Playwright status unknown.");
}
