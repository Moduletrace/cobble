import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

let docker_ok = true;

mock.module("@/src/functions/backend/docker/docker-request", () => ({
    default: async () =>
        docker_ok
            ? { ok: true, data: { IPAM: { Config: [{ Subnet: "172.18.0.0/16", Gateway: "172.18.0.1" }] } } }
            : { ok: false },
}));

const { default: fetchVideoUrl } = await import("./fetch-video-url");

afterAll(() => {
    mock.restore();
});

beforeEach(() => {
    docker_ok = true;
});

describe("fetchVideoUrl", () => {
    test("refuses a non-https URL", async () => {
        await expect(fetchVideoUrl({ url: "http://example.com/video.mp4" })).rejects.toThrow("Only https");
    });

    test("refuses a URL with credentials", async () => {
        await expect(fetchVideoUrl({ url: "https://user:pass@example.com/video.mp4" })).rejects.toThrow("username or password");
    });

    test("refuses loopback", async () => {
        await expect(fetchVideoUrl({ url: "https://127.0.0.1/video.mp4" })).rejects.toThrow("this app itself");
    });

    test("refuses link-local", async () => {
        await expect(fetchVideoUrl({ url: "https://169.254.169.254/video.mp4" })).rejects.toThrow("Link-local");
    });

    test("refuses an address inside the computers' network", async () => {
        await expect(fetchVideoUrl({ url: "https://172.18.0.5/video.mp4" })).rejects.toThrow("computers' network");
    });

    test("fails closed when the computers' network can't be read", async () => {
        docker_ok = false;

        await expect(fetchVideoUrl({ url: "https://93.184.216.34/video.mp4" })).rejects.toThrow("Couldn't check that address");
    });
});
