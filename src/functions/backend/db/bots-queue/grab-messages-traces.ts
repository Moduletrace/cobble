import BunSQLite from "@moduletrace/bun-sqlite";
import type { BotTraceJob } from "@/src/types";
import traceJobsFromRows from "./trace-jobs-from-rows";

type Params = {
    /**
     * Messages the caller already checked the user reaches.
     */
    message_ids: number[];
};

type LinkRow = {
    message_id: number;
    id: number;
    kind: string;
    title: string | null;
    status: string;
    created_at: number;
};

/**
 * The traces behind many bot messages at once (a whole session's "Copy
 * chat" with debug logs), by message id, each message's runs oldest first.
 * Two queries however long the session is, one for which run answered what
 * and one for every run's entries.
 */
export default async function grabMessagesTraces({
    message_ids,
}: Params): Promise<Record<number, BotTraceJob[]>> {
    if (!message_ids.length) return {};

    const links =
        (
            await BunSQLite.sql<LinkRow>({
                sql: `SELECT DISTINCT t.message_id, q.id, q.kind, q.title, q.status, q.created_at
                      FROM bot_job_traces t
                      JOIN bots_queue q ON q.id = t.bots_queue_id
                      WHERE t.message_id IN (${message_ids.map(() => "?").join(",")})
                      ORDER BY q.created_at ASC, q.id ASC`,
                values: message_ids,
            })
        ).payload || [];

    const unique = new Map(
        links.map(({ message_id: _message, ...job }) => [job.id, job]),
    );

    const jobs = await traceJobsFromRows({ jobs: [...unique.values()] });
    const byId = new Map(jobs.map((job) => [job.id, job]));

    const out: Record<number, BotTraceJob[]> = {};

    for (const link of links) {
        const job = byId.get(link.id);

        if (job) (out[link.message_id] ||= []).push(job);
    }

    return out;
}
