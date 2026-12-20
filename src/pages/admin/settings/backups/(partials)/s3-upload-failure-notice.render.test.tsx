import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import S3UploadFailureNotice from "./s3-upload-failure-notice";

/**
 * The notice that the last backup isn't in S3: the reason, and both ways
 * out of it.
 */
describe("S3UploadFailureNotice", () => {
    test("shows why and offers to try again or dismiss it", () => {
        const html = renderToString(<S3UploadFailureNotice error="Access Denied. Give its token write permission." onSettled={() => {}} />).replace(
            /<!-- -->/g,
            "",
        );

        expect(html).toContain("safe on this machine but couldn&#x27;t be sent to S3: Access Denied. Give its token write permission.");
        expect(html).toContain("Try again");
        expect(html).toContain("Dismiss");
    });
});
