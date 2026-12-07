import { AppData } from "@/src/data/app-data";
import dockerRequest from "./docker-request";

export type CustomContainerState = {
    id: string;
    /** `State.Status`: created, running, restarting, exited, paused, dead. */
    state: string;
    /** `State.Health.Status`, or null without a health check. */
    health: "starting" | "healthy" | "unhealthy" | null;
    restart_count: number;
    started_at: number | null;
    exit_code: number | null;
    error: string | null;
    ip_address: string | null;
    labels: Record<string, string>;
};

/**
 * A container's state as a custom container's check needs it, or null
 * when docker has no such container.
 */
export default async function inspectCustomContainer({ container }: { container: string }): Promise<CustomContainerState | null> {
    const res = await dockerRequest<{
        Id: string;
        RestartCount?: number;
        State?: {
            Status?: string;
            StartedAt?: string;
            ExitCode?: number;
            Error?: string;
            Health?: { Status?: string };
        };
        Config?: { Labels?: Record<string, string> };
        NetworkSettings?: { Networks?: Record<string, { IPAddress?: string }> };
    }>({ path: `/containers/${encodeURIComponent(container)}/json` });

    if (res.status == 404) return null;

    if (!res.ok || !res.data) throw new Error(`Couldn't inspect ${container}: ${res.message}`);

    const health = res.data.State?.Health?.Status;
    const started = Date.parse(res.data.State?.StartedAt || "");

    return {
        id: res.data.Id,
        state: res.data.State?.Status || "unknown",
        health: health == "starting" || health == "healthy" || health == "unhealthy" ? health : null,
        restart_count: Number(res.data.RestartCount) || 0,
        started_at: Number.isFinite(started) && started > 0 ? started : null,
        exit_code: res.data.State?.ExitCode ?? null,
        error: res.data.State?.Error || null,
        ip_address: res.data.NetworkSettings?.Networks?.[AppData.DockerNetworkName]?.IPAddress || null,
        labels: res.data.Config?.Labels || {},
    };
}
