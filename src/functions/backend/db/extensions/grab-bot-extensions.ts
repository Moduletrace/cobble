import BunSQLite from "@moduletrace/bun-sqlite";
import type {
    BUN_SQLITE_COBBLE_CUSTOM_TOOLS,
    BUN_SQLITE_COBBLE_KNOWLEDGEBASES,
    BUN_SQLITE_COBBLE_MCP_SERVERS,
    BUN_SQLITE_COBBLE_SKILLS,
} from "@/db/types/db";
import botExtensionsSql from "@/src/utils/bot-extensions-sql";
import parseKnowledgebaseRow from "../knowledgebases/parse-knowledgebase-row";
import parseCustomToolRow from "./parse-custom-tool-row";
import parseMcpServerRow from "./parse-mcp-server-row";
import parseSkillRow from "./parse-skill-row";
import readAddedAt from "./read-added-at";

type Params = {
    bot_id: number | string;
    workspace_id?: number | string | null;
};

/**
 * The MCP servers, custom tools, skills and knowledgebases a bot gets on one run
 * (`botExtensionsSql`): every bot's, its own, and its workspace's there.
 */
export default async function grabBotExtensions({ bot_id, workspace_id }: Params) {
    const [servers, tools, skills, knowledgebases] = await Promise.all([
        BunSQLite.sql<BUN_SQLITE_COBBLE_MCP_SERVERS>(botExtensionsSql({ kind: "mcp", bot_id, workspace_id })),
        BunSQLite.sql<BUN_SQLITE_COBBLE_CUSTOM_TOOLS>(botExtensionsSql({ kind: "tool", bot_id, workspace_id })),
        BunSQLite.sql<BUN_SQLITE_COBBLE_SKILLS>(botExtensionsSql({ kind: "skill", bot_id, workspace_id })),
        BunSQLite.sql<BUN_SQLITE_COBBLE_KNOWLEDGEBASES>(
            botExtensionsSql({ kind: "knowledgebase", bot_id, workspace_id }),
        ),
    ]);

    return {
        servers: (servers.payload || []).map((row) => ({ ...parseMcpServerRow({ row }), added_at: readAddedAt({ row }) })),
        tools: (tools.payload || []).map((row) => ({ ...parseCustomToolRow({ row }), added_at: readAddedAt({ row }) })),
        skills: (skills.payload || []).map((row) => ({ ...parseSkillRow({ row }), added_at: readAddedAt({ row }) })),
        knowledgebases: (knowledgebases.payload || []).map((row) => parseKnowledgebaseRow({ row })),
    };
}
