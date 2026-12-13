import { z } from "zod";
import { model } from "../packages/cli-provider-protocol";

const catalog = z.object({
    models: z.array(z.object({
        slug: z.string(), visibility: z.string(), context_window: z.int().positive().nullish(),
    })),
});

export function codexCatalog(raw: unknown) {
    // Whitelist the two fields Cobble needs. Never forward the CLI's instructions.
    const windows: Record<string, number> = Object.create(null);
    const models = new Set<string>();
    for (const row of catalog.parse(raw).models) {
        if (row.visibility !== "list" || !model.safeParse(row.slug).success) continue;
        models.add(row.slug);
        if (row.context_window) windows[row.slug] = row.context_window;
    }
    if (!models.size) throw new Error("Empty Codex catalog");
    return { models: [...models], windows };
}

export async function discoverCodex(env: Record<string, string | undefined> = {}) {
    const child = Bun.spawn(["codex", "debug", "models"], {
        stdin: "ignore", stdout: "pipe", stderr: "ignore", timeout: 7000, env: { ...process.env, ...env },
    });
    const output = await new Response(child.stdout).text();
    if (await child.exited !== 0 || output.length > 8 * 1024 * 1024) throw new Error("Codex catalog unavailable");
    return codexCatalog(JSON.parse(output));
}
