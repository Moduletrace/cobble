import BunSQLite from "@moduletrace/bun-sqlite";
import { MemoryReviewData } from "@/src/data/memory-review-data";
import grabCrewRole from "@/src/functions/backend/db/access/grab-crew-role";
import grabBotComputers from "@/src/functions/backend/db/computers/grab-bot-computers";
import grabBotSavedText from "@/src/functions/backend/db/bots/grab-bot-saved-text";
import grabUserBot from "@/src/functions/backend/db/bots/grab-user-bot";
import grabReachableEnvs from "@/src/functions/backend/db/envs/grab-reachable-envs";
import type { DueMemoryReview } from "@/src/functions/backend/db/memory-review/grab-due-memory-reviews";
import recordMemoryUpdate from "@/src/functions/backend/db/memory-review/record-memory-update";
import saveMemoryIfUnchanged from "@/src/functions/backend/db/memory-review/save-memory-if-unchanged";
import grabWorkspaceBot from "@/src/functions/backend/db/workspaces/grab-workspace-bot";
import { runWithHarnessUsageScope } from "@/src/harness/usage/harness-usage-scope";
import type { BotMemoryUpdatedData } from "@/src/types";
import maskPasswordFieldValues from "@/src/utils/mask-password-field-values";
import redactSecrets from "@/src/utils/redact-secrets";
import pushToSessionUser from "../push-to-session-user";
import isUserWord from "./is-user-word";
import { MemoryScopes, type MemoryEdit } from "./memory-review-schema";
import reviewConversationMemory from "./review-conversation-memory";
import type { MemoryReviewMessage } from "./types";

/**
 * Reviews what was said in one quiet conversation since its last review and
 * saves what is worth remembering, with a chip under the last bot message
 * it read. The conversation is marked as read up to there, unless the bot
 * started working for the user meanwhile or its memory changed: the next
 * sweep reads it again then. Throws when the model can't answer.
 */
export default async function reviewSessionMemory({ session }: { session: DueMemoryReview }) {
    const { id: session_id, user_id, bot_id, workspace_id } = session;

    const messages =
        (
            await BunSQLite.sql<MemoryReviewMessage>({
                sql: `SELECT id, created_at, author, text, plan_mode, from_ask_id, from_install_request_id,
                        from_coordinator_request_id, from_process_id, carried_from_session_id
                    FROM bot_messages WHERE session_id = ? AND id > ? AND created_at > ? ORDER BY id ASC LIMIT ?`,
                values: [
                    session_id,
                    session.memory_reviewed_message_id || 0,
                    Date.now() - MemoryReviewData.MaxAgeMs,
                    MemoryReviewData.MaxMessages,
                ],
            })
        ).payload || [];
    const last = messages[messages.length - 1];

    if (!last?.id) return;

    const reviewed = async () =>
        void (await BunSQLite.sql({
            sql: `UPDATE bot_sessions SET memory_reviewed_message_id = ? WHERE id = ?`,
            values: [last.id!, session_id],
        }));

    const reached = workspace_id
        ? await grabWorkspaceBot({ workspace_id, bot_id, user_id })
        : await grabUserBot({ bot_id, user_id });
    const answer = messages.findLast((message) => message.author == "bot");

    if (!reached || !answer?.id || !messages.some((message) => isUserWord({ message }))) return await reviewed();

    const computers = await grabBotComputers({ bot_id, workspace_id });
    const envs = await grabReachableEnvs({ bot_id, user_id, workspace_id, computer_id: computers[0]?.id || null });
    const secrets = [...envs.on_computer, ...envs.tools_only].filter((env) => env.secret);
    const before = {
        core: await grabBotSavedText({ kind: "core_memory", bot_id }),
        can_write_core: (await grabCrewRole({ user_id })) != "member",
        user: await grabBotSavedText({ kind: "user_memory", bot_id, user_id }),
        workspace: workspace_id
            ? await grabBotSavedText({ kind: "workspace_memory", bot_id, workspace_id })
            : null,
    };

    /**
     * Charged to the conversation, and to no job or message: it runs after
     * them all, like naming a session.
     */
    const result = await runWithHarnessUsageScope({
        scope: { user_id, bot_id, workspace_id: workspace_id || null, session_id, job_id: null, message_id: null },
        task: () =>
            reviewConversationMemory({
                messages,
                memories: before,
                bot_id,
                workspace_id,
                redact: (text) => redactSecrets({ text: maskPasswordFieldValues({ text }), secrets }),
                signal: AbortSignal.timeout(MemoryReviewData.TimeoutMs),
            }),
    });

    if (!result.accepted.length) return await reviewed();

    const shared = result.accepted.some((edit) => edit.scope != "user");

    if (await botIsWorking({ bot_id, user_id: shared ? null : user_id })) return;

    const saved: MemoryEdit[] = [];

    for (const scope of MemoryScopes) {
        const edits = result.accepted.filter((edit) => edit.scope == scope);

        if (!edits.length) continue;

        const done = await saveMemoryIfUnchanged({
            scope,
            bot_id,
            user_id,
            workspace_id,
            before: before[scope] || "",
            after: result.memories[scope] || "",
        });

        if (done) saved.push(...edits);
    }

    if (!saved.length) return;

    const memory_update_id = await recordMemoryUpdate({
        user_id,
        bot_id,
        session_id,
        workspace_id,
        message_id: Number(answer.id),
        edits: saved,
    });

    await reviewed();

    const data: BotMemoryUpdatedData = { message_id: Number(answer.id), memory_update_id };

    await pushToSessionUser({ session_id, data: { event: "server:bot-memory-updated", data } });
}

/**
 * Whether the bot has a run open for the user anywhere, or for anyone when
 * the memory is shared: a run holds the memory it started with, and saves
 * that memory whole.
 */
async function botIsWorking({ bot_id, user_id }: { bot_id: number; user_id: number | null }) {
    return Boolean(
        (
            await BunSQLite.sql({
                sql: `SELECT q.id FROM bots_queue q JOIN bot_sessions s ON s.id = q.session_id
                    WHERE q.bot_id = ? AND s.user_id = COALESCE(?, s.user_id) AND q.status IN ('pending', 'processing') LIMIT 1`,
                values: [bot_id, user_id],
            })
        ).payload?.[0],
    );
}
