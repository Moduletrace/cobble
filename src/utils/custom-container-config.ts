import { createHash } from "node:crypto";
import { AppData } from "@/src/data/app-data";
import { CustomContainerLabel } from "@/src/dict/custom-container-dict";
import type { CustomContainerData } from "@/src/schemas/custom-container-schema";
import { parsePublishedPort } from "@/src/utils/custom-container-specs";
import shellSplit from "@/src/utils/shell-split";

type ConfigData = Omit<CustomContainerData, "enabled" | "name" | "description">;

type Params = {
    id: number;
    data: ConfigData;
    /**
     * Its env resolved from Settings > Environment (`resolveContainerEnv`):
     * name to value.
     */
    env: Record<string, string>;
    network: string;
    /**
     * The container's data folder as the docker host sees it
     * (`resolveHostPath`); each volume is a folder in it.
     */
    host_data_dir: string;
};

/**
 * Docker takes durations in nanoseconds.
 */
const seconds = (value: number) => value * 1e9;

/**
 * The docker container name a custom container gets; its slug alone is
 * its hostname on the network.
 */
export function customContainerName({ slug }: { slug: string }) {
    return `${AppData.CustomContainerPrefix}-${slug}`;
}

/**
 * The image a container runs: the one it pulls, or for a Dockerfile the
 * tag the app builds it under, named after the container and the
 * Dockerfile's hash so a changed Dockerfile is a new image.
 */
export function customContainerImage({ data }: { data: Pick<ConfigData, "source" | "image" | "dockerfile" | "slug"> }) {
    if (data.source != "dockerfile") return data.image;

    return `${customContainerName({ slug: data.slug })}:${createHash("sha256").update(data.dockerfile).digest("hex").slice(0, 16)}`;
}

/**
 * The body of docker's `/containers/create` for a custom container: its
 * image and command, env, the volumes kept in its data folder, the ports
 * published on the host, docker's restart policy and health check, its
 * limits, and the network it joins with its slug as hostname and alias.
 * Nothing more: no privileges, capabilities or host folders.
 */
export default function customContainerConfig({ id, data, env, network, host_data_dir }: Params) {
    const ports = data.published_ports.map((spec) => parsePublishedPort({ spec }));
    const exposed: Record<string, Record<string, never>> = {};
    const bindings: Record<string, { HostIp: string; HostPort: string }[]> = {};

    if (data.port) exposed[`${data.port}/tcp`] = {};

    for (const port of ports) {
        const key = `${port.container_port}/${port.protocol}`;

        exposed[key] = {};
        bindings[key] = [...(bindings[key] || []), { HostIp: port.ip, HostPort: String(port.host_port) }];
    }

    const command = data.command ? shellSplit({ text: data.command }) : undefined;

    return {
        Image: customContainerImage({ data }),
        Hostname: data.slug,
        Cmd: command?.length ? command : undefined,
        Env: Object.entries(env).map(([key, value]) => `${key}=${value}`),
        Labels: {
            [CustomContainerLabel]: String(id),
        },
        ExposedPorts: exposed,
        Healthcheck: data.health_command
            ? {
                  Test: ["CMD-SHELL", data.health_command],
                  Interval: seconds(data.health_interval_seconds),
                  Timeout: seconds(Math.min(30, data.health_interval_seconds)),
                  StartPeriod: seconds(Math.min(300, Math.max(60, data.health_interval_seconds * 2))),
                  StartInterval: seconds(AppData.CustomContainerHealthStartIntervalSeconds),
                  Retries: data.health_retries,
              }
            : undefined,
        HostConfig: {
            Mounts: data.volumes.map((volume) => ({
                Type: "bind",
                Source: `${host_data_dir.replace(/\/+$/, "")}/${volume.name}`,
                Target: volume.target,
                BindOptions: { CreateMountpoint: true },
            })),
            PortBindings: bindings,
            NetworkMode: network,
            RestartPolicy: { Name: data.restart_policy },
            Init: true,
            Memory: data.memory_mb * 1024 * 1024,
            NanoCpus: Math.round(data.cpus * 1e9),
        },
        NetworkingConfig: {
            EndpointsConfig: { [network]: { Aliases: [data.slug] } },
        },
    };
}

/**
 * What a container was made from, hashed: a save that changes it
 * recreates the container, one that only renames it doesn't. Its env
 * values count too (hashed, never stored), so changing one in Settings >
 * Environment recreates it at the next check.
 */
export function customContainerConfigVersion({ data, env }: { data: ConfigData; env: Record<string, string> }) {
    return createHash("sha256")
        .update(
            JSON.stringify({
                image: customContainerImage({ data }),
                slug: data.slug,
                command: data.command,
                env: Object.entries(env).sort(([a], [b]) => a.localeCompare(b)),
                port: data.port || null,
                volumes: data.volumes,
                published_ports: data.published_ports,
                restart_policy: data.restart_policy,
                health: [data.health_command, data.health_interval_seconds, data.health_retries],
                limits: [data.cpus, data.memory_mb],
            }),
        )
        .digest("hex")
        .slice(0, 32);
}
