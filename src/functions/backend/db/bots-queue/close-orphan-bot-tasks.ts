import BunSQLite from "@moduletrace/bun-sqlite";
import closeOrphanBotTasksSql from "./close-orphan-bot-tasks-sql";

/**
 * Closes `bot_tasks` rows left `active` with no open job, safe on every
 * start (`closeOrphanBotTasksSql`).
 */
export default async function closeOrphanBotTasks() {
    await BunSQLite.sql(closeOrphanBotTasksSql({ before: Date.now() - 10 * 60 * 1000 }));
}
