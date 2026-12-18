import { verifySnapshot } from "./verify-snapshot";
import grabDbBackups from "./grab-db-backups";
import resolveDbBackupPath from "./resolve-db-backup-path";
import spawnBunSQLiteCommand from "./spawn-bun-sqlite-command";

/** Called inside startDataBackupRun, which already owns the backup lock. */
export default async function createDbBackup() {
    const before = new Set(grabDbBackups().map(({ name }) => name));
    await spawnBunSQLiteCommand({ args: ["backup"] });
    const backup = grabDbBackups().find(({ name }) => !before.has(name));
    if (!backup?.size) throw new Error("No database snapshot was created.");
    verifySnapshot({ path: resolveDbBackupPath({ backup_name: backup.name }) });
    return backup;
}
