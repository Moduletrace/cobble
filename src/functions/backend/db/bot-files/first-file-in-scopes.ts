import type { BUN_SQLITE_COBBLE_BOT_FILES } from "@/db/types/db";
import type { StorageScope } from "@/src/utils/storage-access";

type Params<T> = {
    /**
     * Every file with the path asked for, whoever's it is.
     */
    files: T[];
    /**
     * The directories the run may touch, its own first.
     */
    scopes: StorageScope[];
};

/**
 * The file a path alone means: the run's own, else the first of its other
 * directories that has one. Never one outside them.
 */
export default function firstFileInScopes<T extends Pick<BUN_SQLITE_COBBLE_BOT_FILES, "scope" | "owner_id">>({
    files,
    scopes,
}: Params<T>): T | undefined {
    for (const { scope, owner_id } of scopes) {
        const file = files.find((it) => it.scope == scope && Number(it.owner_id) == Number(owner_id));

        if (file) return file;
    }

    return undefined;
}
