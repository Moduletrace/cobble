import BunSQLite from "@moduletrace/bun-sqlite";
import undoMemoryEdit from "@/src/bots-queue/memory-review/undo-memory-edit";
import type { BotMemoryUpdateView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import grabCrewRole from "../access/grab-crew-role";
import grabBotSavedText from "../bots/grab-bot-saved-text";
import grabUserBot from "../bots/grab-user-bot";
import grabWorkspaceBot from "../workspaces/grab-workspace-bot";
import grabMemoryUpdate from "./grab-memory-update";
import saveMemoryIfUnchanged from "./save-memory-if-unchanged";

type Params = {
    memory_update_id: number;
    /**
     * Which of its changes, by place.
     */
    index: number;
    user_id: number | string;
};

const ChangedMessage = `That line has changed in the bot's memory since, so there's nothing to undo. You can edit what it remembers in the bot's panel.`;

/**
 * Takes back one change a memory review made, leaving the rest of the
 * memory as it is now. Undoing it twice changes nothing.
 */
export default async function undoMemoryUpdate({
    memory_update_id,
    index,
    user_id,
}: Params): Promise<BotMemoryUpdateView> {
    const { row, edits } = await grabMemoryUpdate({ memory_update_id, user_id });
    const edit = edits[index];

    if (!edit) throw new AppError(`That change isn't in this memory update.`);
    if (edit.undone) return { id: Number(row.id), edits };

    const bot_id = Number(row.bot_id);
    const workspace_id = edit.scope == "workspace" ? Number(row.workspace_id) : null;
    const reached = workspace_id
        ? await grabWorkspaceBot({ workspace_id, bot_id, user_id })
        : await grabUserBot({ bot_id, user_id });

    if (!reached) throw new AppError(`Bot not found.`);

    if (edit.scope == "core" && (await grabCrewRole({ user_id })) == "member") {
        throw new AppError(`Only an admin can change what the bot remembers for everyone.`);
    }

    const before = await grabBotSavedText({
        kind: `${edit.scope}_memory`,
        bot_id,
        user_id,
        workspace_id,
    });
    const after = undoMemoryEdit({ memory: before, edit });

    if (after === null) throw new AppError(ChangedMessage);

    if (!(await saveMemoryIfUnchanged({ scope: edit.scope, bot_id, user_id, workspace_id, before, after }))) {
        throw new AppError(`The bot's memory changed just now. Try again.`);
    }

    /**
     * Only this change's flag, in SQL: another one undone at the same time
     * keeps its own.
     */
    await BunSQLite.sql({
        sql: `UPDATE bot_memory_updates SET edits = json_set(edits, ?, json('true')), updated_at = ? WHERE id = ?`,
        values: [`$[${index}].undone`, Date.now(), Number(row.id)],
    });

    const fresh = await grabMemoryUpdate({ memory_update_id, user_id });

    return { id: Number(row.id), edits: fresh.edits };
}
