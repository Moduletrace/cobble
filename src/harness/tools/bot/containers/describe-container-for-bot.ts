import { CustomContainerStatuses } from "@/src/dict/custom-container-dict";
import type { CustomContainerView } from "@/src/types";

/**
 * One custom container as a bot reads it: its env as the Settings >
 * Environment keys it reads, never their values.
 */
export default function describeContainerForBot({ container }: { container: CustomContainerView }) {
    const status = (CustomContainerStatuses.find((item) => item.value == container.status)?.title || "unknown").toLowerCase();

    return [
        `#${container.id} "${container.name}" (${status}${container.enabled ? "" : ", turned off"})`,
        container.source == "dockerfile" ? `built from its Dockerfile (image ${container.image})` : `image ${container.image}`,
        `reached at ${container.address}`,
        container.description ? `about: ${container.description}` : "",
        container.env.length ? `env: ${container.env.map((ref) => (ref.name == ref.key ? ref.name : `${ref.name} from ${ref.key}`)).join(", ")}` : "",
        `limits: ${container.cpus} CPU, ${container.memory_mb} MB`,
        container.volumes.length ? `volumes: ${container.volumes.map((volume) => `${volume.name} at ${volume.target}`).join(", ")}` : "",
        container.published_ports.length ? `published on the host: ${container.published_ports.join(", ")}` : "",
        container.restart_count ? `restarted ${container.restart_count} times` : "",
        container.last_error ? `last error: ${container.last_error}` : "",
    ]
        .filter(Boolean)
        .join("; ");
}
