import BunSQLite from "@moduletrace/bun-sqlite";
import type { BotExtensionsPayload } from "@/src/types";
import grabCrewRole from "../access/grab-crew-role";
import countBotConnectors from "../connectors/count-bot-connectors";
import grabBotConnectors from "../connectors/grab-bot-connectors";
import grabBotConnectorRouters from "../connector-routers/grab-bot-connector-routers";
import grabExtensionsOverview from "./grab-extensions-overview";

type Params = {
    /**
     * Who's looking: only super admins and admins (the super admin alone
     * for the coordinator) get what can be added.
     */
    user_id: number | string;
    bot_id: number | string;
    /**
     * The workspace the bot is seen in: its MCP servers, tools and skills show
     * too, not removable from the bot.
     */
    workspace_id?: number | string | null;
};

/**
 * A bot's MCP servers, tools and skills (given to it, and its workspace's there),
 * and the rest of them, which can be added.
 */
export default async function grabBotExtensionsOverview({
    user_id,
    bot_id,
    workspace_id,
}: Params): Promise<BotExtensionsPayload> {
    const [role, bot] = await Promise.all([
        grabCrewRole({ user_id }),
        BunSQLite.sql<{ kind: string }>({ sql: `SELECT kind FROM bots WHERE id = ?`, values: [bot_id] }),
    ]);

    const [overview, connector_count, connector_entries, router_entries] = await Promise.all([
        grabExtensionsOverview({
            can_manage: role == "super_admin" || (role == "admin" && bot.payload?.[0]?.kind != "coordinator"),
            bot_id,
            workspace_id,
        }),
        countBotConnectors({ user_id, bot_id, workspace_id }),
        grabBotConnectors({ user_id, bot_id, workspace_id }),
        grabBotConnectorRouters({ user_id, bot_id, workspace_id }),
    ]);

    /**
     * One icon per app, for the ones a connected account actually reaches
     * here, directly or through a router: a pending sign-in has nothing to
     * use yet.
     */
    const connector_apps = connector_entries
        .filter((entry) => entry.accounts.some((account) => account.status == "connected"))
        .map((entry) => ({
            id: Number(entry.connector.id),
            name: entry.connector.name,
            logo: entry.connector.logo,
        }));

    for (const app of router_entries.flatMap((entry) => entry.router.apps)) {
        if (app.accounts && !connector_apps.some((known) => known.id == app.id)) {
            connector_apps.push({ id: app.id, name: app.name, logo: app.logo });
        }
    }

    return { ...overview, connector_count: connector_count + router_entries.length, connector_apps };
}
