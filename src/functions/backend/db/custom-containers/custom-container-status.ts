import type { CustomContainerStatus } from "@/src/dict/custom-container-dict";
import type { CustomContainerState } from "@/src/functions/backend/docker/inspect-custom-container";

/**
 * What the app calls a container docker described: its state narrowed by
 * its health check.
 */
export default function customContainerStatus({ state }: { state: CustomContainerState | null }): CustomContainerStatus {
    if (!state) return "missing";

    if (state.state == "running") {
        if (state.health == "unhealthy") return "unhealthy";
        if (state.health == "starting") return "starting";
        return "running";
    }

    if (state.state == "restarting") return "restarting";
    if (state.state == "paused") return "stopped";

    return "exited";
}
