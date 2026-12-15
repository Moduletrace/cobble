import { AppData } from "@/src/data/app-data";
import extensionAddedDate from "./extension-added-date";

type Recent = { name: string; slug?: string; added_at?: number | null };

type Params = {
    servers: Recent[];
    tools: Recent[];
    now: number;
};

/**
 * One line per MCP server or custom tool that reached the bot within
 * `AppData.ExtensionRecentDays`, newest first, for `recentExtensionsNote`.
 */
export default function recentExtensionLines({ servers, tools, now }: Params) {
    const since = now - AppData.ExtensionRecentDays * 24 * 60 * 60 * 1000;

    const entries = [
        ...servers.map((server) => ({ ...server, kind: `MCP server, tools ${server.slug}__*` })),
        ...tools.map((tool) => ({ ...tool, kind: "tool" })),
    ].filter((entry) => (entry.added_at ?? 0) >= since);

    return entries
        .sort((a, b) => (b.added_at ?? 0) - (a.added_at ?? 0))
        .map((entry) => `- ${entry.name} (${entry.kind}, added ${extensionAddedDate({ at: entry.added_at! })})`);
}
