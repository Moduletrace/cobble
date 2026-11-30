import { Database } from "bun:sqlite";

type Params = {
    /**
     * The live database file.
     */
    source: string;
    /**
     * Where the copy goes. Must not exist yet.
     */
    target: string;
};

/**
 * Copies a live SQLite database into one consistent file with
 * `VACUUM INTO`, which reads the whole database inside one read
 * transaction, so writes made while it runs are either all in the copy or
 * none of them. A data archive used to tar the live file, which the app
 * writes every few seconds, so tar failed with "file changed as we read
 * it" and the copy it kept was torn anyway.
 *
 * Its own read-only connection, so it needs no extension loaded (the
 * vec0 tables' rows are plain shadow tables) and never touches the app's.
 */
export default function snapshotDatabaseFile({ source, target }: Params) {
    const db = new Database(source, { readonly: true });

    try {
        db.run("PRAGMA busy_timeout = 5000;");
        db.run("VACUUM INTO ?", [target]);
    } finally {
        db.close();
    }
}
