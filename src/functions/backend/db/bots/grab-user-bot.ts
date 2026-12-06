import type { BotWithFace } from "@/src/types";
import BunSQLite from "@moduletrace/bun-sqlite";
import reachableBotsSql from "@/src/utils/crew-access/reachable-bots-sql";
import botFaceSql from "@/src/utils/bot-face-sql";
import grabCrewRole from "../access/grab-crew-role";

type Params = {
    bot_id: number | string;
    user_id: number | string;
};

/**
 * A bot, with the user's own face (`botFaceSql`), only if the user
 * reaches it somewhere: in its own chat (`chatBotsSql`) or in a workspace
 * they're in, where it may be limited to the bots picked for them
 * (`reachableBotsSql`). Super admins and admins reach every worker; only the super
 * admin reaches the coordinator.
 */
export default async function grabUserBot({
    bot_id,
    user_id,
}: Params): Promise<BotWithFace | null> {
    const access = reachableBotsSql({ role: await grabCrewRole({ user_id }), user_id });

    const face = botFaceSql({ user_id });

    const res = await BunSQLite.sql<BotWithFace>({
        sql: `SELECT b.*, ${face.sql} FROM bots b WHERE b.id = ? AND ${access.sql} LIMIT 1`,
        values: [...face.values, bot_id, ...access.values],
    });

    return res.payload?.[0] || null;
}
