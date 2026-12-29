import type { HarnessTool } from "../types";
import { ToolGroups } from "./tool-groups";

type Params = {
    tools: HarnessTool[];
    /**
     * Tools of a family the run carries from its first turn all the same.
     */
    keep_loaded?: readonly string[];
};

/**
 * Names the bot's own tools into their families (`ToolGroups`) so a run
 * can defer whole families and load them by name (`runTextLoop` decides
 * when: always in a reply, by the model's window in a task run). A tool in no family is left alone, and one an extension already
 * deferred keeps its own flag.
 */
export default function groupTools({ tools, keep_loaded = [] }: Params): HarnessTool[] {
    const group_of = new Map<string, string>();

    for (const [group, names] of Object.entries(ToolGroups)) {
        for (const name of names) {
            if (!group_of.has(name)) group_of.set(name, group);
        }
    }

    return tools.map((tool) => {
        const group = group_of.get(tool.name);

        return group ? { ...tool, group, deferred: !keep_loaded.includes(tool.name) } : tool;
    });
}
