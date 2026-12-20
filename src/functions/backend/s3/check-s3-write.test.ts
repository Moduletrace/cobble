import { describe, expect, test } from "bun:test";
import checkS3Write from "./check-s3-write";

function serve({ allow_write }: { allow_write: boolean }) {
    const seen: string[] = [];

    const server = Bun.serve({
        port: 0,
        fetch(req) {
            seen.push(req.method);

            if (req.method == "PUT" && !allow_write) {
                return new Response(
                    `<?xml version="1.0" encoding="UTF-8"?><Error><Code>AccessDenied</Code><Message>Access Denied</Message></Error>`,
                    { status: 403, headers: { "content-type": "application/xml" } },
                );
            }

            return new Response("", { status: 200 });
        },
    });

    return { server, seen };
}

const config = (port: number) => ({
    provider: "custom" as const,
    endpoint: `http://localhost:${port}`,
    region: "us-east-1",
    access_key_id: "k",
    secret_access_key: "s",
});

describe("checkS3Write", () => {
    test("a key that can write passes and leaves nothing behind", async () => {
        const { server, seen } = serve({ allow_write: true });

        try {
            expect(await checkS3Write({ config: config(server.port!), bucket: "demo-bucket" })).toBeNull();
            expect(seen).toContain("PUT");
            expect(seen).toContain("DELETE");
        } finally {
            server.stop(true);
        }
    });

    test("a read-only key is told so, with what to change", async () => {
        const { server } = serve({ allow_write: false });

        try {
            const problem = await checkS3Write({ config: config(server.port!), bucket: "demo-bucket" });

            expect(problem).toContain("Access Denied");
            expect(problem).toContain("Object Read & Write");
        } finally {
            server.stop(true);
        }
    });
});
