import BunSQLite from "@moduletrace/bun-sqlite";
import { grabHarnessUsageScope } from "@/src/harness/usage/harness-usage-scope";
import recordJobFileSql from "./record-job-file-sql";

type Params = {
    file_id: number | string;
};

/**
 * Notes a file on the job saving it, when a job is (the run's usage scope
 * names it), so a run that fails later can still hand it over and a retry
 * doesn't make it again. Never throws: the file itself is saved.
 */
export default async function recordJobFile({ file_id }: Params) {
    const job_id = grabHarnessUsageScope()?.job_id;

    if (!job_id) return;

    await BunSQLite.sql(recordJobFileSql({ job_id, file_id })).catch(() => {});
}
