import BunSQLite from "@moduletrace/bun-sqlite";
import type { TaskNote } from "@/src/types";

type Params = {
    task_id: number | string;
};

/**
 * A task's log, oldest first, each note with the bot that wrote it and its look. The
 * caller checked who is asking reaches the task.
 */
export default async function grabTaskNotes({ task_id }: Params): Promise<TaskNote[]> {
    const res = await BunSQLite.sql<TaskNote>({
        sql: `SELECT n.*, nb.name AS bot_name, nb.hue AS bot_hue, nb.color AS bot_color,
                nb.stone AS bot_stone, nb.image_media_id AS bot_image_media_id
            FROM task_notes n
            LEFT JOIN bots nb ON nb.id = n.bot_id
            WHERE n.task_id = ? ORDER BY n.id ASC`,
        values: [Number(task_id)],
    });

    return res.payload || [];
}
