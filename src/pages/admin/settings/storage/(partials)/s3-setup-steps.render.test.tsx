import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import S3SetupSteps from "./s3-setup-steps";

const render = (steps: Parameters<typeof S3SetupSteps>[0]["steps"]) =>
    renderToString(<S3SetupSteps steps={steps} />).replace(/<!-- -->/g, "");

/**
 * The result of testing a setup: each step says in words how it went, and a
 * failure carries its reason.
 */
describe("S3SetupSteps", () => {
    test("a read-only key shows that reading worked and writing failed, with why", () => {
        const html = render([
            { label: "Reach the service", status: "ok", detail: "It answered and took the key." },
            { label: "Read the bucket", status: "ok" },
            { label: "Write to the bucket", status: "fail", detail: `Access Denied. Give its token "Object Read & Write".` },
        ]);

        expect(html).toContain("Read the bucket: Worked");
        expect(html).toContain("Write to the bucket: Failed");
        expect(html).toContain("Object Read &amp; Write");
        expect(html).toContain('role="alert"');
    });

    test("a step that wasn't tried says so", () => {
        const html = render([{ label: "Write to the bucket", status: "skipped", detail: "Checked once the bucket exists." }]);

        expect(html).toContain("Write to the bucket: Not tried");
        expect(html).not.toContain('role="alert"');
    });
});
