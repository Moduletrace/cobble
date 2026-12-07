import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import { grabCustomContainer } from "@/src/functions/backend/db/custom-containers/grab-custom-containers";
import { ProvisioningContainers } from "@/src/functions/backend/db/custom-containers/provision-custom-container";
import readCustomContainerLog from "@/src/functions/backend/db/custom-containers/read-custom-container-log";
import syncCustomContainers from "@/src/functions/backend/db/custom-containers/sync-custom-containers";
import inspectCustomContainer from "@/src/functions/backend/docker/inspect-custom-container";
import { customContainerName } from "@/src/utils/custom-container-config";
import type { HarnessTool } from "../../../types";

type Args = { container_id: number; max_seconds?: number };

/**
 * The coordinator waits for a custom container it just had made or
 * changed, reading the app's record and docker itself every few seconds,
 * and gets the answer the moment there is one: up (healthy, or running
 * with no health check), or failed, unhealthy or exited with the end of
 * its build output or log. Bots polled the container's address from a
 * computer instead, and kept polling one whose build had already failed.
 */
export default function waitForContainerTool(): HarnessTool<Args> {
    const max = AppData.CustomContainerWaitMaxSeconds;

    return {
        name: "wait_for_container",
        description: `Wait for a custom container (id from list_containers) to finish setting up after it was confirmed, changed or restarted: its build or pull, its start and its first health check. Returns as soon as it is up, or as soon as it failed, went unhealthy or exited, with the end of its build output or log saying why. Use this, never a loop polling its address from a computer: a failed build never answers there. Waits at most max_seconds (default ${AppData.CustomContainerWaitDefaultSeconds}, at most ${max}); when it is still building by then, call it again.`,
        schema: z.object({
            container_id: z.number().int().positive(),
            max_seconds: z.number().int().min(5).max(max).optional(),
        }),
        timeout_ms: (max + 30) * 1000,
        run: async ({ args, signal }) => {
            const deadline = Date.now() + (args.max_seconds || AppData.CustomContainerWaitDefaultSeconds) * 1000;
            let last = "";

            while (!signal.aborted) {
                const { view } = await grabCustomContainer({ container_id: args.container_id });
                const label = `Container #${view.id} (${view.name}, ${view.slug}${view.port ? `:${view.port}` : ""})`;
                const setting_up = ProvisioningContainers.has(view.id) || view.status == "creating" || view.status == "building";

                if (!setting_up) {
                    if (view.status == "failed") {
                        return await withLog({
                            id: view.id,
                            part: view.source == "dockerfile" && view.build_log ? "build" : "all",
                            text: `${label} failed to set up: ${view.last_error || "no reason recorded"}.`,
                        });
                    }
                    if (!view.enabled) return `${label} is turned off.`;

                    const state = await inspectCustomContainer({ container: customContainerName({ slug: view.slug }) });

                    if (!state) {
                        last = `docker has no container for it yet`;
                    } else if (state.state == "running" && state.health != "starting" && state.health != "unhealthy") {
                        settle();
                        return `${label} is up${state.health == "healthy" ? " and healthy" : " (it has no health check)"}. Computers reach it at ${view.slug}${view.port ? `:${view.port}` : ""}.`;
                    } else if (state.health == "unhealthy") {
                        settle();
                        return await withLog({ id: view.id, part: "container", text: `${label} runs but its health check fails.` });
                    } else if (state.state == "exited" || state.state == "dead") {
                        settle();
                        return await withLog({ id: view.id, part: "container", text: `${label} exited (code ${state.exit_code ?? "unknown"}${state.error ? `, ${state.error}` : ""}).` });
                    } else if (state.restart_count >= 3) {
                        settle();
                        return await withLog({ id: view.id, part: "container", text: `${label} keeps crashing: docker restarted it ${state.restart_count} times.` });
                    } else {
                        last = state.health == "starting" ? `running, its health check hasn't passed yet` : `docker reports it ${state.state}`;
                    }
                } else {
                    last = view.status == "building" ? `still building its image` : `still being set up`;
                }

                if (Date.now() >= deadline) return `${label} isn't ready yet: ${last}. Call wait_for_container again to keep waiting.`;

                await Bun.sleep(AppData.CustomContainerWaitPollMs);
            }

            return `Stopped waiting.`;
        },
    };
}

/**
 * Brings the app's record up to what docker says now, rather than at the
 * next minute's sync. Fire and forget.
 */
function settle() {
    syncCustomContainers().catch(() => {});
}

/**
 * The answer with why: a failed build's whole output (every step and the
 * exact error, so the next Dockerfile fixes the right thing), else the
 * end of what the container printed.
 */
async function withLog({ id, text, part }: { id: number; text: string; part: "all" | "build" | "container" }) {
    const { log } = await readCustomContainerLog({ container_id: id, part }).catch(() => ({ log: "" }));
    const body = part == "build" ? log.trim() : log.trim().slice(-AppData.CustomContainerWaitLogChars);

    if (!body) return text;

    return part == "build" ? `${text}\n\nIts whole build output:\n${body}` : `${text}\n\nEnd of its log:\n${body}`;
}
