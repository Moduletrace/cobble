import type { DataBackupRun } from "@/src/types";
import adminFetchHandler from "@/src/functions/frontend/admin-fetch-handler";

export default async function createBackup() {
    if (!window.confirm(`Create a new database backup now?`)) {
        return { success: false, cancelled: true };
    }

    const res = await adminFetchHandler<DataBackupRun>({
        url: "/api/admin/backups/create",
        method: "POST",
    }).catch(() => null);

    if (res && !res.success && res.msg && !/json|unexpected token/i.test(res.msg)) return { success: false, msg: res.msg };
    if (!res?.success || !res.singleRes) return { success: false, msg: "Could not confirm the backup. Refresh to check its status." };
    return { success: true, run: res.singleRes };
}
