type Params = {
    bot_id: number | string;
    session_id: number | string;
    /**
     * Only a task with this title. Without it, any open task.
     */
    title?: string;
    /**
     * Only a task on this computer.
     */
    computer_id?: number | string | null;
    /**
     * The run asking: a task run handing its work on is not the open run
     * that work would wait behind. Without it, a task report's `send_reply`
     * with `work` was refused against its own job (jobs 680 and 700), and a
     * finished report was thrown away.
     */
    exclude_job_id?: number | string | null;
};

/**
 * The bot's latest task in this session that's still queued or working
 * (with this title, on this computer, when given), leaving out the run
 * that asks.
 */
export default function openBotTaskSql({ bot_id, session_id, title, computer_id, exclude_job_id }: Params) {
    const exclude = Number(exclude_job_id) || 0;

    return {
        sql: `SELECT id, status, title FROM bots_queue
            WHERE bot_id = ? AND session_id = ? AND kind = 'task'
                AND status IN ('pending', 'processing')
                ${title != undefined ? `AND lower(trim(title)) = lower(trim(?))` : ""}
                ${computer_id ? `AND computer_id = ?` : ""}
                ${exclude ? `AND id != ?` : ""}
            ORDER BY id DESC LIMIT 1`,
        values: [
            bot_id,
            session_id,
            ...(title != undefined ? [title] : []),
            ...(computer_id ? [Number(computer_id)] : []),
            ...(exclude ? [exclude] : []),
        ],
    };
}
