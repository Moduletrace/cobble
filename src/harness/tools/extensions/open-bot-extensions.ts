import grabBotExtensions from "@/src/functions/backend/db/extensions/grab-bot-extensions";
import grabComputerEnvs from "@/src/functions/backend/db/envs/grab-computer-envs";
import grabRunEnvs from "@/src/functions/backend/db/extensions/grab-run-envs";
import type { KnowledgebaseRecord, SkillRecord } from "@/src/types";
import mcpToolName from "@/src/utils/mcp-tool-name";
import recentExtensionLines from "@/src/utils/recent-extension-lines";
import { recentExtensionsNote } from "@/src/data/harness-prompts";
import redactSecrets from "@/src/utils/redact-secrets";
import mcpHarnessTool from "../../mcp/mcp-harness-tool";
import openMcpServer from "../../mcp/open-mcp-server";
import type { HarnessTool } from "../../types";
import buildCustomTool from "../custom/build-custom-tool";
import type { ComputerRunDirs } from "@/src/utils/computer-work-dirs";

type Params = {
    bot_id: number | string;
    /**
     * The user the run is for: their personal envs for the bot fill
     * templates and reach scripts.
     */
    user_id?: number | string | null;
    workspace_id?: number | string | null;
    /**
     * Where script tools run: the task's computer, or in chat the bot's
     * current one. None leaves script tools out.
     */
    computer_id?: number | string | null;
    /**
     * The run's folders on that computer (`computerRunDirs`), where its
     * scripts run.
     */
    dirs: ComputerRunDirs;
    /**
     * Names the run's built-in tools already use: they win.
     */
    taken?: string[];
    signal?: AbortSignal;
};

export type OpenBotExtensions = {
    tools: HarnessTool[];
    /**
     * For the system prompt: the MCP servers and tools that reached the bot
     * lately, and anything wrong (an MCP server with no tools listed), so
     * the bot can say so. Empty otherwise.
     */
    note: string;
    /**
     * The skills the run has, for `openBotSkills`: read from the same query
     * as the MCP servers and tools.
     */
    skills: SkillRecord[];
    /**
     * The knowledgebases the run has, for `openBotKnowledgebases`.
     */
    knowledgebases: KnowledgebaseRecord[];
    close: () => Promise<void>;
};

/**
 * The MCP servers' and custom tools' tools a bot gets on one run
 * (`grabBotExtensions`), as harness tools. MCP tools are built from each
 * server's last listing (`<slug>__<tool>`), deferred until the run loads
 * them (`HarnessTool.deferred`), and connect on their first call,
 * so a run that doesn't use them never waits on them. Secret env values are
 * blanked out of every result. Call `close` when the run ends.
 */
export default async function openBotExtensions({
    bot_id,
    user_id,
    workspace_id,
    computer_id,
    dirs,
    taken = [],
    signal,
}: Params): Promise<OpenBotExtensions> {
    const { servers, tools, skills, knowledgebases } = await grabBotExtensions({ bot_id, workspace_id });

    if (!servers.length && !tools.length) {
        return { tools: [], note: "", skills, knowledgebases, close: async () => {} };
    }

    const envs = await grabRunEnvs({ bot_id, user_id, workspace_id });
    /**
     * A custom tool's arguments are filled the same way its template is
     * (`fillEnvArgs`), and a key the run only has on its computer is one the
     * model is told to use by name: an argument naming it must fill in, not
     * be sent as that template. The run's own envs win on a key they share.
     */
    const arg_envs = tools.length
        ? [
              ...new Map(
                  [
                      ...(computer_id
                          ? await grabComputerEnvs({ computer_id, bot_id, user_id, workspace_id })
                          : []),
                      ...envs,
                  ].map((env) => [env.key, env]),
              ).values(),
          ]
        : [];
    const secrets = envs.filter((env) => env.secret);
    const redact = (text: string) => redactSecrets({ text, secrets });
    const names = new Set(taken);
    const result: HarnessTool[] = [];
    const notes: string[] = [];
    const opened: ReturnType<typeof openMcpServer>[] = [];

    const add = (tool: HarnessTool | null) => {
        if (!tool || names.has(tool.name)) return;
        names.add(tool.name);
        result.push(tool);
    };

    for (const tool of tools) {
        add(buildCustomTool({ tool, envs, arg_envs, computer_id, bot_id, user_id, workspace_id, dirs }));
    }

    for (const server of servers) {
        const listed = server.tools.filter((tool) => !server.excluded_tools.includes(tool.name));

        if (!listed.length) {
            notes.push(
                `- ${server.name}: ${server.status == "error" ? `unavailable (${redact(server.last_error).slice(0, 300)})` : "no tools listed yet"}.`,
            );
            continue;
        }

        const open = openMcpServer({ server, envs, signal });
        opened.push(open);

        /**
         * Deferred: listed by name until the run loads them (`load_tools`).
         * One server's definitions alone ran to 30,000 characters, sent
         * with every turn of every run.
         */
        for (const tool of listed) {
            add({
                ...mcpHarnessTool({
                    name: mcpToolName({ slug: server.slug, name: tool.name }),
                    tool: { ...tool, description: `${server.name}: ${tool.description}` },
                    client: open.client,
                    redact,
                }),
                deferred: true,
            });
        }
    }

    const recent = recentExtensionsNote({
        lines: recentExtensionLines({ servers, tools, now: Date.now() }),
    });
    const broken = notes.length
        ? `These MCP servers were set up for you but you can't use them right now; if the user needs them, say so (an admin fixes them in Settings, under MCPs):\n${notes.join("\n")}`
        : "";

    return {
        tools: result,
        skills,
        knowledgebases,
        note: [recent, broken].filter(Boolean).join("\n\n"),
        close: async () => {
            await Promise.all(opened.map((open) => open.close()));
        },
    };
}
