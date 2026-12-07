import { describe, expect, test } from "bun:test";
import customContainerConfig, { customContainerConfigVersion, customContainerImage, customContainerName } from "./custom-container-config";

const env = { POSTGRES_PASSWORD: "secret" };

const data = {
    slug: "postgres",
    source: "image" as const,
    image: "postgres:17",
    dockerfile: "",
    command: "",
    env: [{ name: "POSTGRES_PASSWORD", key: "DB_PASSWORD" }],
    port: 5432,
    volumes: [{ name: "pgdata", target: "/var/lib/postgresql/data" }],
    published_ports: ["15432:5432"],
    restart_policy: "unless-stopped" as const,
    health_command: "pg_isready -U postgres",
    health_interval_seconds: 10,
    health_retries: 3,
    restart_unhealthy: true,
    cpus: 1,
    memory_mb: 512,
};

describe("customContainerConfig", () => {
    const config = customContainerConfig({ id: 4, data, env, network: "cobble", host_data_dir: "/data/containers/4/" });

    test("joins the network under its slug", () => {
        expect(config.Hostname).toBe("postgres");
        expect(config.NetworkingConfig.EndpointsConfig.cobble!.Aliases).toEqual(["postgres"]);
        expect(customContainerName({ slug: "postgres" })).toBe("cobble-container-postgres");
    });

    test("keeps volumes in its data folder and publishes on loopback", () => {
        expect(config.HostConfig.Mounts[0]!.Source).toBe("/data/containers/4/pgdata");
        expect(config.HostConfig.PortBindings["5432/tcp"]).toEqual([{ HostIp: "127.0.0.1", HostPort: "15432" }]);
        expect(config.Env).toEqual(["POSTGRES_PASSWORD=secret"]);
    });

    test("health check, limits, and no privileges", () => {
        expect(config.Healthcheck?.Test).toEqual(["CMD-SHELL", "pg_isready -U postgres"]);
        expect(config.HostConfig.Memory).toBe(512 * 1024 * 1024);
        expect(config.HostConfig).not.toHaveProperty("Privileged");
        expect(config.HostConfig).not.toHaveProperty("CapAdd");
        expect(config.Cmd).toBeUndefined();
    });

    test("a command is split", () => {
        const custom = customContainerConfig({ id: 1, data: { ...data, command: `redis-server --save ""` }, env, network: "n", host_data_dir: "/d" });

        expect(custom.Cmd).toEqual(["redis-server", "--save", ""]);
    });

    test("the version follows what the container is made from", () => {
        const base = customContainerConfigVersion({ data, env });

        expect(customContainerConfigVersion({ data, env: { POSTGRES_PASSWORD: "other" } })).not.toBe(base);
        expect(customContainerConfigVersion({ data: { ...data, restart_unhealthy: false }, env })).toBe(base);
    });

    test("a Dockerfile is built under a tag that follows its text", () => {
        const built = { ...data, source: "dockerfile" as const, image: "", dockerfile: "FROM alpine:3\nRUN apk add curl\n" };
        const tag = customContainerImage({ data: built });

        expect(tag).toMatch(/^cobble-container-postgres:[0-9a-f]{16}$/);
        expect(customContainerConfig({ id: 4, data: built, env, network: "cobble", host_data_dir: "/d" }).Image).toBe(tag);
        expect(customContainerImage({ data: { ...built, dockerfile: "FROM alpine:3\n" } })).not.toBe(tag);
        expect(customContainerConfigVersion({ data: { ...built, dockerfile: "FROM alpine:3\n" }, env })).not.toBe(
            customContainerConfigVersion({ data: built, env }),
        );
    });
});
