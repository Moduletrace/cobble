import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOTS_QUEUE } from "@/db/types/db";
import parseJobJson from "@/src/bots-queue/parse-job-json";
import { AppData } from "@/src/data/app-data";
import readMadeFileIds from "@/src/utils/read-made-file-ids";

type Params = {
    job: Pick<BUN_SQLITE_COBBLE_BOTS_QUEUE, "params">;
};

export type JobFile = { id: number; path: string };

/**
 * The files a job's attempts saved that are still there, the latest
 * `AppData.BotFailedJobFilesMax`, oldest first.
 */
export default async function grabJobFiles({ job }: Params): Promise<JobFile[]> {
    const ids = readMadeFileIds({ params: parseJobJson({ text: job.params }) }).slice(-AppData.BotFailedJobFilesMax);

    if (!ids.length) return [];

    const res = await BunSQLite.sql<JobFile>({
        sql: `SELECT id, path FROM bot_files WHERE id IN (${ids.map(() => "?").join(", ")}) ORDER BY id`,
        values: ids,
    });

    return res.payload || [];
}
