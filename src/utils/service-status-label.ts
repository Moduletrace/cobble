import { ServiceStatuses } from "@/src/dict/service-dict";
import type { ServiceView } from "@/src/types";

/**
 * A service's state in words, and whether it is a fault the row should
 * show as one.
 */
export default function serviceStatusLabel({ service }: { service: Pick<ServiceView, "status" | "enabled"> }) {
    const title = ServiceStatuses.find((status) => status.value == service.status)?.title || "Unknown";

    return {
        title,
        fault: service.enabled && ["failed", "unhealthy", "backoff", "exited"].includes(service.status),
    };
}
