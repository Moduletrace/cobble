import fs from "fs";
import os from "os";
import path from "path";
import { AppData } from "@/src/data/app-data";
import grabDirNames from "@/src/utils/grab-dir-names";
import grabBackupArchiveDir from "@/src/utils/grab-backup-archive-dir";
import grabDataBackups from "./grab-data-backups";
import listArchiveExclusions from "./list-archive-exclusions";
import snapshotDatabaseFile from "./snapshot-database-file";
import BunSQLiteConfig from "@/bun-sqlite.config";

/**
 * The live database's sidecars: the rollback journal, or WAL and its
 * index. The snapshot replaces all of them.
 */
const DatabaseSidecarSuffixes = ["", "-journal", "-wal", "-shm"];

export type CreatedDataBackup = {
    name: string;
    path: string;
};

/**
 * Writes one archive of the install's data (`DATA_DIR`: database, media,
 * bot and workspace files, MCP installs, Chrome profiles) into
 * `BACKUP_ARCHIVE_DIR` and keeps only the newest
 * `AppData.DataBackupsKept`. Every entry sits under one root folder named
 * after the archive, so extracting it lands one folder.
 *
 * The database is never tarred live: the app writes it every few seconds,
 * so tar exited 1 with "./db/cobble: file changed as we read it" and kept
 * a torn copy. A `VACUUM INTO` snapshot (`snapshotDatabaseFile`) goes in
 * at `db/<db_name>` instead, and the live file and its journal are left
 * out. Anything else changing mid-read (a bot saving a file, Chrome
 * writing its cookies) is only tar's exit 1, which still means a whole
 * archive, so that is a success; 2 and up fail the run.
 *
 * It leaves out what is rebuilt on demand or kept elsewhere
 * (`listArchiveExclusions`): a computer's own folders, Chrome profile
 * caches, the database snapshots and bun-sqlite's scratch space. Without
 * that, an install's 178 MB of bot files came with 2457 MB of computer
 * workspaces and 993 MB of browser caches, and every archive carried it
 * again.
 *
 * It takes no lock: callers run inside `startDataBackupRun`, which holds
 * the backup run lock (`withBackupRunLock`) for the whole run, so the
 * archive route and a restore's safety copy never take it twice.
 */
export default async function writeDataBackupArchive(): Promise<CreatedDataBackup> {
    const { DATA_DIR } = grabDirNames();
    const archive_dir = grabBackupArchiveDir();
    const archive_name = `${AppData.DataBackupNamePrefix}${Date.now()}.tar.gz`;
    const archive_root = archive_name.replace(/\.tar\.gz$/, "");
    const archive_path = path.join(archive_dir, archive_name);
    const part_path = `${archive_path}.part`;
    const excl_dir = fs.mkdtempSync(path.join(os.tmpdir(), "cobble-archive-"));
    const excl_path = path.join(excl_dir, "exclude.txt");
    const db_file = path.join(DATA_DIR, "db", BunSQLiteConfig.db_name);
    const has_db = fs.existsSync(db_file);
    // Staged under a name of its own: the live file's member path is
    // excluded, and tar would drop a staged file of the same name too.
    const snapshot_member = `./db/${BunSQLiteConfig.db_name}.snapshot`;

    try {
        const exclusions = await listArchiveExclusions({ data_dir: DATA_DIR });

        if (has_db) {
            for (const suffix of DatabaseSidecarSuffixes) {
                exclusions.push(`./db/${BunSQLiteConfig.db_name}${suffix}`);
            }

            fs.mkdirSync(path.join(excl_dir, "db"), { recursive: true });
            snapshotDatabaseFile({
                source: db_file,
                target: path.join(excl_dir, snapshot_member),
            });
        }

        fs.writeFileSync(excl_path, exclusions.map((line) => `${line}\n`).join(""));

        const proc = Bun.spawn(
            [
                "tar",
                "-czf",
                part_path,
                // Every member (`.`, `./db`, `./media/x`, ...) is moved
                // under one folder named after the archive, so an extract
                // drops a single folder rather than a heap of files.
                // Two expressions: the root `.` itself and every `./`
                // member, so the whole archive sits under one folder named
                // after it and an extract drops a single folder.
                // The database snapshot first takes the live file's
                // place (`db/<db_name>`).
                "--transform",
                `s,^\\./db/${BunSQLiteConfig.db_name}\\.snapshot$,${archive_root}/db/${BunSQLiteConfig.db_name},;s,^\\.$,${archive_root},;s,^\\./,${archive_root}/,`,
                // A file written while tar reads it (a bot's save, a
                // Chrome profile) is exit 1, not a broken archive.
                "--warning=no-file-changed",
                "--warning=no-file-removed",
                // The exclusions are exact member paths
                // (`listArchiveExclusions`), never patterns: a folder a
                // bot named `node_modules!` or `Cache*` must not take a
                // real one with it.
                "--no-wildcards",
                `--exclude-from=${excl_path}`,
                "-C",
                DATA_DIR,
                ".",
                ...(has_db ? ["-C", excl_dir, snapshot_member] : []),
            ],
            {
                cwd: process.cwd(),
                env: process.env,
                stdin: "ignore",
                stdout: "pipe",
                stderr: "pipe",
            },
        );

        const [stdout, stderr, exit_code] = await Promise.all([
            new Response(proc.stdout).text(),
            new Response(proc.stderr).text(),
            proc.exited,
        ]);

        // GNU tar: 1 is "some files differ" (changed while read), and the
        // archive is still whole; 2 is a fatal error.
        if (exit_code !== 0 && exit_code !== 1) {
            throw new Error(
                stderr.trim() ||
                    stdout.trim() ||
                    `tar failed (exit ${exit_code})`,
            );
        }

        // Only a finished archive takes its real name, so a failed or
        // cut-off run is never listed or downloaded.
        fs.renameSync(part_path, archive_path);
    } finally {
        if (fs.existsSync(part_path)) {
            fs.rmSync(part_path, { force: true });
        }

        fs.rmSync(excl_dir, { recursive: true, force: true });
    }

    const old = grabDataBackups().slice(AppData.DataBackupsKept);

    for (const backup of old) {
        fs.rmSync(path.join(archive_dir, backup.name), { force: true });
    }

    return {
        name: archive_name,
        path: archive_path,
    };
}