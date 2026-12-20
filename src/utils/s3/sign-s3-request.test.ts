import { expect, test } from "bun:test";
import signS3Request from "./sign-s3-request";

test("signs a bucket request the way Bun's own S3 client signs an object one", async () => {
    let seen: Headers | undefined;

    const server = Bun.serve({
        port: 0,
        fetch(req) {
            seen = req.headers;

            return new Response("", { status: 200 });
        },
    });

    try {
        const client = new Bun.S3Client({
            accessKeyId: "AKIDEXAMPLE",
            secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY",
            endpoint: `http://localhost:${server.port}`,
            region: "eu-west-1",
            bucket: "demo-bucket",
        });

        await client.file("a/b.txt").exists();

        const date = seen!.get("x-amz-date")!;
        const now = new Date(date.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z"));

        const mine = signS3Request({
            method: "HEAD",
            url: new URL(`http://localhost:${server.port}/demo-bucket/a/b.txt`),
            region: "eu-west-1",
            access_key_id: "AKIDEXAMPLE",
            secret_access_key: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY",
            payload_hash: "UNSIGNED-PAYLOAD",
            now,
        });

        expect(mine["x-amz-date"]).toBe(date);
        expect(mine.authorization).toBe(seen!.get("authorization")!);
    } finally {
        server.stop(true);
    }
});
