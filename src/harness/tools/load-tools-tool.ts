import { z } from "zod";
import type { HarnessTool } from "../types";

type Params = {
    /**
     * The run's deferred tools (`HarnessTool.deferred`).
     */
    deferred: HarnessTool[];
    /**
     * The tools the run carries from its start. They aren't in the loadable
     * list, so a run that asks for one is told it can call it.
     */
    ready: HarnessTool[];
    /**
     * Whether a tool is already loaded.
     */
    isLoaded: (name: string) => boolean;
    /**
     * Loads them: their definitions go with every turn from the next one.
     */
    onLoad: (names: string[]) => void;
};

export const LoadToolsToolName = "load_tools";

/**
 * Brings deferred tools into the run (`runTextLoop`): the model sees them
 * listed by name in its prompt and loads the ones it needs, rather than
 * every turn carrying every extension's definitions. A name ending in `*`
 * loads every deferred tool it starts; a family's name (`tasks`, `plans`)
 * loads every tool in it.
 */
export default function loadToolsTool({ deferred, ready, isLoaded, onLoad }: Params): HarnessTool<{ names: string[] }> {
    return {
        name: LoadToolsToolName,
        description: `Loads tools from the "Tools you can load" list in your instructions, so you can call them from your next step. Give their exact names, a family's name to load all of it ("tasks"), or "<prefix>*" to load every listed tool starting with the prefix (e.g. one server's). Load only what you're about to use.`,
        schema: z.object({
            names: z.array(z.string().trim().min(1).max(200)).min(1).max(40),
        }),
        run: async ({ args }) => {
            const found = new Set<string>();
            const carried = new Set<string>();
            const missing: string[] = [];

            for (const name of args.names) {
                const matches = (tool: HarnessTool) =>
                    name.endsWith("*") ? tool.name.startsWith(name.slice(0, -1)) : tool.name == name || tool.group == name;
                const loadable = deferred.filter(matches);
                const held = ready.filter(matches);

                if (!loadable.length && !held.length) missing.push(name);

                for (const tool of loadable) found.add(tool.name);
                for (const tool of held) carried.add(tool.name);
            }

            const fresh = [...found].filter((name) => !isLoaded(name));
            const already = [...found].filter((name) => isLoaded(name));

            if (fresh.length) onLoad(fresh);

            return [
                fresh.length ? `Loaded: ${fresh.join(", ")}. Call them from your next step.` : "",
                already.length ? `Already loaded: ${already.join(", ")}.` : "",
                carried.size ? `Already yours, no loading needed: ${[...carried].join(", ")}.` : "",
                missing.length
                    ? `Not in the list: ${missing.join(", ")}. Use the exact names or family names under "Tools you can load", and a computer or browser tool a reply doesn't carry is work for send_reply with status "working".`
                    : "",
            ]
                .filter(Boolean)
                .join("\n");
        },
    };
}
