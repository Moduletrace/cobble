import BunSQLite from "@moduletrace/bun-sqlite";
import deleteMedia from "@/src/functions/backend/db/media/delete-media";
import purgeStorage, { grabStorageMediaIds } from "@/src/functions/backend/db/bot-files/purge-storage";
import { grabTaskMediaIds } from "@/src/functions/backend/db/tasks/purge-task-media";
import passOnBotTasks from "@/src/functions/backend/db/tasks/pass-on-bot-tasks";
import AppError from "@/src/utils/app-error";
import { logError } from "@/src/functions/backend/logger";
import endAsksForBot from "../asks/end-asks-for-bot";
import removeBotProcesses from "../bot-processes/remove-bot-processes";
import stopBotServices from "../services/stop-bot-services";
import { clearEnvCache } from "../envs/grab-all-envs";
import grabUserBot from "./grab-user-bot";
import assertCrewManager from "@/src/functions/backend/db/access/assert-crew-manager";

type Params = {
    user_id: number | string;
    bot_id: number | string;
};

/**
 * Deletes one of the user's worker bots with its conversations, tasks,
 * jobs, models, envs (users' personal secrets for it too) and workspace
 * places. A job it's running stops: it loses
 * its row. The coordinator can't be deleted.
 */
export default async function deleteBot({ user_id, bot_id }: Params) {
    await assertCrewManager({ user_id });

    const bot = await grabUserBot({ bot_id, user_id });

    if (!bot?.id) {
        throw new AppError(`Bot not found.`);
    }

    if (bot.kind == "coordinator") {
        throw new AppError(`The coordinator can't be deleted.`);
    }

    /**
     * Read before the delete: the files' rows go with the bot, and so do its
     * tasks and the links to what they filed.
     */
    const file_media_ids = await grabStorageMediaIds({ scope: "bot", owner_id: bot.id! }).catch(
        () => [],
    );
    const task_media_ids = await grabTaskMediaIds({ bot_id: bot.id! }).catch(() => []);

    /**
     * Its tasks in workspaces belong to the workspace: they go to each one's
     * admin bot (else the coordinator) instead of cascading away with its
     * own list.
     */
    await passOnBotTasks({ bot_id: bot.id, bot_name: bot.name });

    /**
     * Explicitly, since foreign keys are off outside the server process.
     */
    await BunSQLite.sql({ sql: `DELETE FROM bot_types WHERE bot_id = ?`, values: [bot.id] });

    await BunSQLite.sql({ sql: `DELETE FROM envs WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM secret_requests WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM install_requests WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM coordinator_requests WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM bot_questions WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM bot_graphics WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM bot_memory_updates WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM bot_user_visits WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM workspace_user_bots WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM browser_access WHERE bot_id = ?`, values: [bot.id] });
    await BunSQLite.sql({ sql: `DELETE FROM s3_bucket_bots WHERE bot_id = ?`, values: [bot.id] });
    await stopBotServices({ bot_id: bot.id });
    await removeBotProcesses({ bot_id: bot.id });

    const res = await BunSQLite.sql({ sql: `DELETE FROM bots WHERE id = ?`, values: [bot.id] });

    if (!res.success) {
        throw new Error(`Couldn't delete the bot: ${res.error}`);
    }

    clearEnvCache();

    /**
     * After the row is gone, so a request it asked isn't answered into a
     * conversation that no longer exists. Left open, a request tied to this
     * bot is never pruned and spends the other bot's open-request allowance
     * for good.
     */
    await endAsksForBot({ bot_id: bot.id! }).catch(async (error: unknown) => {
        await logError({ title: `Requests of bot #${bot.id} not ended`, error }).catch(() => {});
        return [];
    });

    if (bot.image_media_id) {
        await deleteMedia({ id: bot.image_media_id, user_id: Number(user_id) }).catch(() => {});
    }

    /**
     * What the bot's tasks filed and no folder owns (a chat upload): the
     * links went with the tasks, so these bytes would be stranded.
     */
    await deleteMedia({ ids: task_media_ids, user_id: Number(user_id), can_delete_all_media: true }).catch(
        () => {},
    );

    /**
     * Its folder goes with it: the bytes, their `media` rows and the search
     * vectors.
     */
    await purgeStorage({ scope: "bot", owner_id: bot.id!, media_ids: file_media_ids });

    return bot;
}
