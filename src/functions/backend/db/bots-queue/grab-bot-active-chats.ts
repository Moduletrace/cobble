import BunSQLite from "@moduletrace/bun-sqlite";
import type { BotActiveChat } from "@/src/types";
import conversationHref from "@/src/utils/conversation-href";
import grabCrewRole from "../access/grab-crew-role";
import activeChatsSql from "./active-chats-sql";

type Params = {
    bot_id: number | string;
    user_id: number | string;
    /**
     * The session on screen, which never lists itself.
     */
    exclude_session_id?: number | string | null;
};

type Row = {
    session_id: number;
    workspace_id: number | null;
    workspace_name: string | null;
    workspace_image_media_id: number | null;
    title: string | null;
    session_status: string | null;
    routine_id: number | null;
    hook_id: number | null;
    task_id: number | null;
    job_id: number;
    job_kind: string;
    job_title: string | null;
    job_status: string;
    step: string | null;
};

/**
 * The user's other conversations with the bot that have a run open right
 * now (`activeChatsSql`), so a conversation can say where else the bot is
 * working. A thread that isn't its place's active one opens by its id.
 */
export default async function grabBotActiveChats({
    bot_id,
    user_id,
    exclude_session_id,
}: Params): Promise<BotActiveChat[]> {
    const role = await grabCrewRole({ user_id });
    const res = await BunSQLite.sql<Row>(activeChatsSql({ bot_id, user_id, role, exclude_session_id }));

    return (res.payload || []).map((row) => {
        const workspace_id = Number(row.workspace_id) || null;

        return {
            session_id: Number(row.session_id),
            workspace_id,
            workspace_name: row.workspace_name || null,
            workspace_image_media_id: Number(row.workspace_image_media_id) || null,
            title: row.title || null,
            thread_kind: row.routine_id ? "routine" : row.hook_id ? "hook" : row.task_id ? "task" : null,
            job_id: Number(row.job_id),
            job_kind: row.job_kind,
            job_title: row.job_title || null,
            job_status: row.job_status,
            step: row.step || null,
            href: conversationHref({
                bot_id,
                workspace_id,
                session_id: row.session_status == "active" ? null : row.session_id,
            }),
        };
    });
}
