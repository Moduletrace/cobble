import { S3BackupPrefix, S3BotPrefix, S3WorkspacePrefix, type S3Area } from "@/src/dict/s3-dict";
import AppError from "@/src/utils/app-error";

type Params = {
    area: S3Area;
    bot_id: number | string;
    workspace_id?: number | string | null;
    /**
     * Inside the area. Empty means the area itself (a listing).
     */
    path?: string;
    /**
     * Whether `area: "bucket"` is the run's to use (the coordinator).
     */
    whole_bucket?: boolean;
};

const KeyMaxBytes = 1024;

/**
 * The bucket key a tool call means, or why it can't have it. A bot's
 * paths are relative to its area, so it can't name another bot's folder,
 * and nothing can reach `backups/`: the database archive in there holds
 * every secret the install has. Absolute paths, `..`, `.`, backslashes,
 * control characters and empty segments are refused rather than tidied,
 * since two spellings of one key are how a guard gets walked around.
 */
export default function resolveS3Key({ area, bot_id, workspace_id, path = "", whole_bucket }: Params) {
    const clean = path.trim();

    if (clean.startsWith("/")) throw new AppError("Use a path inside your area, without a leading slash.");
    if (/[\\\u0000-\u001f\u007f]/.test(clean)) throw new AppError("That path has characters a key can't have.");

    const segments = clean ? clean.split("/") : [];
    const last = segments.length - 1;

    segments.forEach((segment, index) => {
        if (segment == "." || segment == "..") throw new AppError("A path can't use . or .. segments.");
        if (!segment && index != last) throw new AppError("A path can't have empty folders (//).");
    });

    const base =
        area == "own"
            ? `${S3BotPrefix}${Number(bot_id)}/`
            : area == "workspace"
              ? workspace_id
                  ? `${S3WorkspacePrefix}${Number(workspace_id)}/`
                  : (() => {
                        throw new AppError("There is no workspace here: use your own area.");
                    })()
              : whole_bucket
                ? ""
                : (() => {
                      throw new AppError(`Only the coordinator works in the whole bucket. Use "own" or "workspace".`);
                  })();

    const key = `${base}${clean}`;

    if (key == S3BackupPrefix.slice(0, -1) || key.startsWith(S3BackupPrefix)) {
        throw new AppError("The backups folder is off limits.");
    }

    if (new TextEncoder().encode(key).length > KeyMaxBytes) throw new AppError("That path is too long.");

    return key;
}
