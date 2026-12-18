import globalCache from "@/src/utils/global-cache";
import AppError from "@/src/utils/app-error";
import type { DataBackupRun, DataBackupRunKind } from "@/src/types";
import withBackupRunLock, { isBackupRunning } from "./with-backup-run-lock";

/**
 * Changes every time the process starts, so the page can tell a restore
 * restarted the app (the run it started belonged to another boot).
 */
const slot = globalCache<{ boot_id: string; run?: Omit<DataBackupRun, "boot_id"> }>({ name: "cobble.backupRun" });
const state = slot.get() ?? { boot_id: crypto.randomUUID() };
slot.set(state);
export const BootId = state.boot_id;

type Params = {
    kind: DataBackupRunKind;
    /**
     * The archive or restore itself. It resolves to the archive's name.
     */
    task: () => Promise<string>;
};

/**
 * Starts a snapshot, archive or restore in the background and hands back
 * its state at once. These operations may outlast a request, so the
 * route answers straight away and the page polls `data-status` until the
 * run is done or failed. Throws while any backup or restore is running,
 * before anything starts.
 */
export function startDataBackupRun({ kind, task }: Params): DataBackupRun {
    if (isBackupRunning() || state.run?.status == "running") {
        throw new AppError(`Another backup or restore is already running`);
    }

    const started = {
        kind,
        status: "running" as const,
        started_at: Date.now(),
    };

    state.run = started;

    withBackupRunLock({ task })
        .then((name) => {
            if (state.run !== started) return;
            state.run = { ...started, status: "done", name, finished_at: Date.now() };
        })
        .catch((error: unknown) => {
            if (state.run !== started) return;
            state.run = {
                ...started,
                status: "failed",
                error: error instanceof Error ? error.message : String(error),
                finished_at: Date.now(),
            };
        });

    return grabDataBackupRun();
}

/**
 * The last backup or restore this process started, if any, with this boot's
 * id.
 */
export function grabDataBackupRun(): DataBackupRun {
    return { ...(state.run ?? { status: "idle" }), boot_id: BootId };
}
