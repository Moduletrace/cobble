import { describe, expect, test } from "bun:test";
import testS3Setup from "./test-s3-setup";

const ListXml = `<?xml version="1.0"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><IsTruncated>false</IsTruncated></ListBucketResult>`;
const Denied = `<?xml version="1.0"?><Error><Code>AccessDenied</Code><Message>Access Denied</Message></Error>`;

function serve({ bucket_status, allow_write }: { bucket_status: number; allow_write: boolean }) {
    return Bun.serve({
        port: 0,
        fetch(req) {
            const url = new URL(req.url);
            const is_bucket = url.pathname == "/demo-bucket" || url.pathname == "/demo-bucket/";

            if (is_bucket && req.method == "HEAD") return new Response("", { status: bucket_status });
            if (is_bucket && req.method == "GET") return new Response(ListXml, { headers: { "content-type": "application/xml" } });
            if (req.method == "PUT" && !allow_write) return new Response(Denied, { status: 403, headers: { "content-type": "application/xml" } });

            return new Response("", { status: 200 });
        },
    });
}

const config = (port: number) => ({
    provider: "custom" as const,
    endpoint: `http://localhost:${port}`,
    region: "us-east-1",
    access_key_id: "k",
    secret_access_key: "s",
});

const run = async (options: Parameters<typeof serve>[0]) => {
    const server = serve(options);

    try {
        return await testS3Setup({ config: config(server.port!), bucket: "demo-bucket" });
    } finally {
        server.stop(true);
    }
};

describe("testS3Setup", () => {
    test("a key that reads and writes passes every step", async () => {
        const result = await run({ bucket_status: 200, allow_write: true });

        expect(result.ok).toBe(true);
        expect(result.steps.map((step) => step.status)).toEqual(["ok", "ok", "ok", "ok"]);
    });

    test("a read-only key reads but is told it can't write, and why", async () => {
        const result = await run({ bucket_status: 200, allow_write: false });
        const by = Object.fromEntries(result.steps.map((step) => [step.label, step]));

        expect(result.ok).toBe(false);
        expect(by["Read the bucket"]!.status).toBe("ok");
        expect(by["Write to the bucket"]!.status).toBe("fail");
        expect(by["Write to the bucket"]!.detail).toContain("Object Read & Write");
    });

    test("a bucket that isn't there yet is not a failure, and nothing after it is tried", async () => {
        const result = await run({ bucket_status: 404, allow_write: true });

        expect(result.ok).toBe(true);
        expect(result.steps.at(-1)).toMatchObject({ label: "Write to the bucket", status: "skipped" });
        expect(result.steps.some((step) => step.detail?.includes("Saving creates it"))).toBe(true);
    });

    test("a refused key stops at the first step with the reason", async () => {
        const result = await run({ bucket_status: 403, allow_write: true });

        expect(result.ok).toBe(false);
        expect(result.steps[0]).toMatchObject({ label: "Reach the service", status: "fail" });
        expect(result.steps[0]!.detail).toContain("refused the key");
    });
});
