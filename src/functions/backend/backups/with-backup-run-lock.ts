import globalCache from "@/src/utils/global-cache";

// Creation, polling and restore routes can live in separate bundles.
const lock = globalCache<boolean>({ name: "cobble.backupLock" });

type Params<T> = {
    task: () => Promise<T>;
};

/**
 * Whether a backup or restore of any kind holds the lock right now, so a
 * background run can be refused before it starts.
 */
export function isBackupRunning() {
    return lock.get() === true;
}

/**
 * Runs one backup or restore at a time, whichever kind it is, so a
 * database snapshot, a database restore and a whole-data archive never
 * overlap and never fight over the same files. Hands back what the task
 * returned.
 */
export default async function withBackupRunLock<T>({ task }: Params<T>) {
    if (isBackupRunning()) {
        throw new Error(`Another backup or restore is already running`);
    }

    lock.set(true);

    try {
        return await task();
    } finally {
        lock.clear();
    }
}
