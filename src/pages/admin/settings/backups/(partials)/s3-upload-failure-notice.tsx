import { useState } from "react";
import Tag from "@moduletrace/twui/elements/Tag";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Stack from "@moduletrace/twui/layout/Stack";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";

type Props = {
    /**
     * Why the last backup couldn't be sent to S3.
     */
    error: string;
    /**
     * It was sent after all, or the notice was dismissed.
     */
    onSettled: (params: { sent: boolean }) => void;
};

/**
 * The notice that the last backup is safe on this machine but isn't in S3,
 * with the reason, a way to send it again and a way to clear the notice. A
 * second failure replaces the reason it shows.
 */
export default function S3UploadFailureNotice({ error, onSettled }: Props) {
    const [reason, setReason] = useState(error);
    const [busy, setBusy] = useState<"retry" | "dismiss">();

    const act = async (action: "retry" | "dismiss") => {
        if (busy) return;

        setBusy(action);

        const res = await postAdminApi({
            path: action == "retry" ? "backups/s3-retry-upload" : "backups/s3-dismiss-upload-error",
            body: {},
        });

        setBusy(undefined);

        if (!res.success) {
            setReason(res.msg || "That didn't work.");
            return;
        }

        onSettled({ sent: action == "retry" });
    };

    return (
        <Stack className="w-full gap-2! items-stretch">
            <Tag color="error">The last backup is safe on this machine but couldn&apos;t be sent to S3: {reason}</Tag>
            <Row className="gap-2!">
                <Button
                    title="Send the last backup to the bucket again"
                    type="button"
                    variant="outlined"
                    color="gray"
                    size="smaller"
                    disabled={Boolean(busy)}
                    onClick={() => act("retry")}
                >
                    {busy == "retry" ? "Sending..." : "Try again"}
                </Button>
                <Button
                    title="Clear this notice"
                    type="button"
                    size="smaller"
                    variant="ghost"
                    color="gray"
                    disabled={Boolean(busy)}
                    onClick={() => act("dismiss")}
                >
                    Dismiss
                </Button>
            </Row>
        </Stack>
    );
}
