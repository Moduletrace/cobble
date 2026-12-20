import BunSQLiteConfig from "@/bun-sqlite.config";
import { AppData } from "@/src/data/app-data";
import { S3BackupPrefix } from "@/src/dict/s3-dict";
import AppError from "@/src/utils/app-error";

export type S3BackupKind = "db" | "data";

const DbNameRegex = () => new RegExp(`^${BunSQLiteConfig.db_name}-\\d+$`);
const DataNameRegex = () => new RegExp(`^${AppData.DataBackupNamePrefix}\\d+\\.tar\\.gz$`);

/**
 * The bucket key of a backup, `backups/db/<name>` or `backups/data/<name>`.
 * Only names a backup of that kind really has are accepted, so a request
 * can't reach another key (or `..` out of the folder).
 */
export default function s3BackupKey({ kind, name }: { kind: S3BackupKind; name: string }) {
    const valid = kind == "db" ? DbNameRegex().test(name) : DataNameRegex().test(name);

    if (!valid) throw new AppError("That isn't a backup name.");

    return `${S3BackupPrefix}${kind}/${name}`;
}

export function s3BackupFolder({ kind }: { kind: S3BackupKind }) {
    return `${S3BackupPrefix}${kind}/`;
}
