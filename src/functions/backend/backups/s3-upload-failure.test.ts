import { describe, expect, test } from "bun:test";
import {
    grabDataBackupRun,
    grabFailedS3Upload,
    noteDataBackupS3,
    settleDataBackupS3,
    startDataBackupRun,
} from "./data-backup-run";

async function finishedRun({ kind, s3 }: { kind: "db_backup" | "archive"; s3?: { bucket: string; error?: string } }) {
    startDataBackupRun({
        kind,
        task: async () => {
            if (s3) noteDataBackupS3({ s3 });

            return "cobble-1";
        },
    });

    for (let i = 0; i < 50 && grabDataBackupRun().status == "running"; i++) await Bun.sleep(5);
}

describe("a backup whose copy in S3 failed", () => {
    test("is remembered with its kind and name until retried or dismissed", async () => {
        await finishedRun({ kind: "db_backup", s3: { bucket: "b", error: "Access Denied" } });

        expect(grabFailedS3Upload()).toEqual({ name: "cobble-1", kind: "db" });

        settleDataBackupS3({});

        expect(grabFailedS3Upload()).toBeNull();
        expect(grabDataBackupRun().status).toBe("done");
    });

    test("an archive's failure is a data backup, and a retry's new reason replaces the old", async () => {
        await finishedRun({ kind: "archive", s3: { bucket: "b", error: "first" } });

        expect(grabFailedS3Upload()?.kind).toBe("data");

        settleDataBackupS3({ s3: { bucket: "b", error: "second" } });

        expect(grabDataBackupRun().s3?.error).toBe("second");
    });

    test("a backup that reached the bucket leaves nothing to retry", async () => {
        await finishedRun({ kind: "archive", s3: { bucket: "b" } });

        expect(grabFailedS3Upload()).toBeNull();
    });
});
