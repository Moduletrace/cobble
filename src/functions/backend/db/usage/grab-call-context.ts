import BunSQLite from "@moduletrace/bun-sqlite";
import type { CallContextPart, MessageCallContext } from "@/src/types";

type Params = {
    /**
     * A message the caller already checked the user reaches.
     */
    message_id: number;
    /**
     * One of its calls (`token_usages`). One of another message's reads as
     * nothing kept.
     */
    call_id: number;
};

/**
 * What one model call of a message was sent (`recordCallContext`), in the
 * order the model read it.
 */
export default async function grabCallContext({ message_id, call_id }: Params): Promise<MessageCallContext> {
    const res = await BunSQLite.sql<CallContextPart>({
        sql: `SELECT p.id, p.role, p.name, p.text, p.data
              FROM harness_call_contexts c
              JOIN token_usages u ON u.id = c.token_usage_id
              JOIN json_each(c.parts) j
              JOIN harness_call_context_parts p ON p.id = j.value AND p.session_id = c.session_id
              WHERE c.token_usage_id = ? AND u.message_id = ?
              ORDER BY j.key ASC`,
        values: [call_id, message_id],
    });

    return { parts: res.payload || [] };
}
