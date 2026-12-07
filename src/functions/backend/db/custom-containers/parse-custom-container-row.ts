import type { BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import type { CustomContainerRestartPolicy, CustomContainerStatus } from "@/src/dict/custom-container-dict";
import {
    CustomContainerEnvRefSchema,
    CustomContainerVolumeSchema,
    type CustomContainerData,
    type CustomContainerEnvRef,
} from "@/src/schemas/custom-container-schema";
import type { CustomContainerView } from "@/src/types";
import { customContainerImage } from "@/src/utils/custom-container-config";
import parseJsonColumn from "../extensions/parse-json-column";

/**
 * A `custom_containers` row read whole: what it is made from and how
 * Settings and the bots show it. Its env is references to Settings >
 * Environment, never values.
 */
export default async function parseCustomContainerRow({ row }: { row: BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS }) {
    const env = parseJsonColumn<unknown[]>({ text: row.env, fallback: [] }).flatMap((item) => {
        const parsed = CustomContainerEnvRefSchema.safeParse(item);

        return parsed.success ? [parsed.data as CustomContainerEnvRef] : [];
    });

    const data: CustomContainerData = {
        name: row.name || row.slug || `Container ${row.id}`,
        slug: row.slug || "",
        description: row.description || "",
        source: row.source == "dockerfile" ? "dockerfile" : "image",
        image: row.image || "",
        dockerfile: row.dockerfile || "",
        command: row.command || "",
        env,
        port: row.port ? Number(row.port) : null,
        volumes: parseJsonColumn<unknown[]>({ text: row.volumes, fallback: [] }).flatMap((item) => {
            const parsed = CustomContainerVolumeSchema.safeParse(item);

            return parsed.success ? [parsed.data] : [];
        }),
        published_ports: parseJsonColumn<string[]>({ text: row.published_ports, fallback: [] }),
        restart_policy: (row.restart_policy || "unless-stopped") as CustomContainerRestartPolicy,
        health_command: row.health_command || "",
        health_interval_seconds: Number(row.health_interval_seconds) || 30,
        health_retries: Number(row.health_retries) || 3,
        restart_unhealthy: Number(row.restart_unhealthy) != 0,
        cpus: Number(row.cpus) || AppData.CustomContainerDefaultCpus,
        memory_mb: Number(row.memory_mb) || AppData.CustomContainerDefaultMemoryMb,
        enabled: Number(row.enabled) != 0,
    };

    const view: CustomContainerView = {
        id: Number(row.id),
        name: data.name,
        slug: data.slug,
        description: data.description,
        source: data.source,
        image: customContainerImage({ data }),
        dockerfile: data.dockerfile,
        build_log: row.build_log || "",
        command: data.command,
        env,
        port: data.port ?? null,
        address: data.port ? `${data.slug}:${data.port}` : data.slug,
        volumes: data.volumes,
        published_ports: data.published_ports,
        restart_policy: data.restart_policy,
        health_command: data.health_command,
        health_interval_seconds: data.health_interval_seconds,
        health_retries: data.health_retries,
        restart_unhealthy: data.restart_unhealthy,
        cpus: data.cpus,
        memory_mb: data.memory_mb,
        enabled: data.enabled,
        status: (row.status || "unknown") as CustomContainerStatus,
        ip_address: row.ip_address || null,
        restart_count: Number(row.restart_count) || 0,
        started_at: row.started_at ? Number(row.started_at) : null,
        checked_at: row.checked_at ? Number(row.checked_at) : null,
        last_error: row.last_error || null,
    };

    return { data, view, row };
}
