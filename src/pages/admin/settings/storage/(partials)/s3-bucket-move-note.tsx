import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { PublicS3Bucket } from "@/src/types";

type Props = {
    bucket: PublicS3Bucket;
    busy?: boolean;
    onRetry: () => void;
    onCancel: () => void;
};

/**
 * How a rename stands: copying (nothing to do), failed (the old bucket is
 * untouched; run it again or give it up), or finished with an old bucket
 * that couldn't be deleted.
 */
export default function S3BucketMoveNote({ bucket, busy, onRetry, onCancel }: Props) {
    if (bucket.move_status == "copying") {
        return (
            <Span className="text-[13px] leading-[18px] text-ink">
                Copying everything to {bucket.move_to}. {bucket.bucket} is deleted only once the copy is checked.
            </Span>
        );
    }

    if (bucket.move_status == "failed") {
        return (
            <Stack className="gap-2! items-stretch">
                <Span role="alert" className="text-[13px] leading-[18px] text-ink">
                    Renaming to {bucket.move_to} failed: {bucket.move_error}. {bucket.bucket} is untouched and still in use.
                </Span>
                <Row className="gap-2!">
                    <Button title="Run the rename again" type="button" size="small" disabled={busy} onClick={onRetry}>
                        Try again
                    </Button>
                    <Button
                        title="Keep the old name"
                        type="button"
                        size="small"
                        variant="ghost"
                        color="gray"
                        disabled={busy}
                        onClick={onCancel}
                    >
                        Keep the old name
                    </Button>
                </Row>
            </Stack>
        );
    }

    if (bucket.move_error) {
        return (
            <Span role="alert" className="text-[13px] leading-[18px] text-ink">
                {bucket.move_error}
            </Span>
        );
    }

    return null;
}
