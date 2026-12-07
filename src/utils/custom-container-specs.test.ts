import { describe, expect, test } from "bun:test";
import {
    checkCustomContainerSlug,
    checkCustomContainerVolume,
    checkCustomContainerVolumeName,
    customContainerVolumeName,
    parsePublishedPort,
} from "./custom-container-specs";

describe("checkCustomContainerSlug", () => {
    test("takes a plain hostname", () => {
        expect(checkCustomContainerSlug({ slug: " postgres " })).toBe("postgres");
        expect(checkCustomContainerSlug({ slug: "redis-2" })).toBe("redis-2");
    });

    test("refuses bad or reserved names", () => {
        expect(() => checkCustomContainerSlug({ slug: "Postgres" })).toThrow();
        expect(() => checkCustomContainerSlug({ slug: "2db" })).toThrow();
        expect(() => checkCustomContainerSlug({ slug: "db-" })).toThrow();
        expect(() => checkCustomContainerSlug({ slug: "localhost" })).toThrow();
        expect(() => checkCustomContainerSlug({ slug: "cobble-computer-3" })).toThrow();
        expect(() => checkCustomContainerSlug({ slug: "cobble" })).toThrow();
    });
});

describe("parsePublishedPort", () => {
    test("defaults to the host's loopback", () => {
        expect(parsePublishedPort({ spec: "8080:80" })).toEqual({ ip: "127.0.0.1", host_port: 8080, container_port: 80, protocol: "tcp" });
    });

    test("takes an ip and a protocol", () => {
        expect(parsePublishedPort({ spec: "0.0.0.0:53:53/udp" })).toEqual({ ip: "0.0.0.0", host_port: 53, container_port: 53, protocol: "udp" });
    });

    test("refuses nonsense", () => {
        expect(() => parsePublishedPort({ spec: "80" })).toThrow();
        expect(() => parsePublishedPort({ spec: "99999:80" })).toThrow();
    });
});

describe("volumes", () => {
    test("absolute paths only", () => {
        expect(checkCustomContainerVolume({ target: "/var/lib//data/" })).toBe("/var/lib/data");
        expect(() => checkCustomContainerVolume({ target: "data" })).toThrow();
        expect(() => checkCustomContainerVolume({ target: "/a/../b" })).toThrow();
        expect(() => checkCustomContainerVolume({ target: "/" })).toThrow();
    });

    test("a volume's folder follows its path", () => {
        expect(customContainerVolumeName({ target: "/var/lib/postgresql/data" })).toBe("var-lib-postgresql-data");
    });
});

describe("checkCustomContainerVolumeName", () => {
    test("takes a folder name", () => {
        expect(checkCustomContainerVolumeName({ name: " pgdata " })).toBe("pgdata");
        expect(checkCustomContainerVolumeName({ name: "app_cache-2.0" })).toBe("app_cache-2.0");
    });

    test("refuses a path, a dot folder or nothing", () => {
        expect(() => checkCustomContainerVolumeName({ name: "a/b" })).toThrow();
        expect(() => checkCustomContainerVolumeName({ name: ".." })).toThrow();
        expect(() => checkCustomContainerVolumeName({ name: ".hidden" })).toThrow();
        expect(() => checkCustomContainerVolumeName({ name: "" })).toThrow();
    });
});

describe("CustomContainerVolumeSchema", () => {
    test("reads a bare path from before volumes had names", async () => {
        const { CustomContainerProposalDataSchema } = await import("@/src/schemas/custom-container-schema");

        expect(CustomContainerProposalDataSchema.parse({ volumes: ["/app/auth", { name: "db", target: "/data" }] }).volumes).toEqual([
            { name: "app-auth", target: "/app/auth" },
            { name: "db", target: "/data" },
        ]);
    });
});
