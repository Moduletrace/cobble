import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import grabUserBot from "../bots/grab-user-bot";
import grabConnectorRouter from "./grab-connector-router";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    router_id: number | string;
    /**
     * Shows it in the user's runs on the bot, or takes it away.
     */
    attached: boolean;
};

/**
 * A user's own attachment of a router to a bot: its apps reach their runs
 * there, with the accounts those runs reach, and nobody else's.
 */
export default async function setBotConnectorRouter({ user_id, bot_id, router_id, attached }: Params) {
    const [bot, router] = await Promise.all([grabUserBot({ bot_id, user_id }), grabConnectorRouter({ router_id })]);

    if (!bot) throw new AppError(`You don't reach that bot.`);

    if (attached && !router.enabled) throw new AppError(`${router.name} is switched off.`);

    const now = Date.now();
    const res = attached
        ? await BunSQLite.sql({
              sql: `INSERT OR IGNORE INTO bot_connector_routers (created_at, updated_at, bot_id, user_id, router_id) VALUES (?, ?, ?, ?, ?)`,
              values: [now, now, Number(bot.id), Number(user_id), router.id],
          })
        : await BunSQLite.sql({
              sql: `DELETE FROM bot_connector_routers WHERE bot_id = ? AND user_id = ? AND router_id = ?`,
              values: [Number(bot.id), Number(user_id), router.id],
          });

    if (!res.success) throw new Error(`Couldn't change the bot's routers: ${res.error}`);

    return { bot, router };
}
