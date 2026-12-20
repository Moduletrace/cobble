import BunSQLite from "@moduletrace/bun-sqlite";

/**
 * At boot: a rename still `copying` belongs to a process that is gone. The
 * old bucket was never touched, so it is marked failed and the page offers
 * Retry or Cancel.
 */
export default async function failInterruptedS3Moves() {
    await BunSQLite.sql({
        sql: `UPDATE s3_buckets SET move_status = 'failed', move_error = 'The app restarted while the content was being copied. The old bucket is untouched.', updated_at = ?
            WHERE move_status = 'copying'`,
        values: [Date.now()],
    });
}
