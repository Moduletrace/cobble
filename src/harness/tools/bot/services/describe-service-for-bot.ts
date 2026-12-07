import type { ServiceView } from "@/src/types";
import serviceStatusLabel from "@/src/utils/service-status-label";

/**
 * One service as a bot reads it: id, name, state, where and as whom it
 * runs, its command and address, and what went wrong last.
 */
export default function describeServiceForBot({ service }: { service: ServiceView }) {
    const status = serviceStatusLabel({ service }).title.toLowerCase();
    const parts = [
        `#${service.id} "${service.name}" (${status}${service.enabled ? "" : ", turned off"})`,
        `on computer ${service.computer_id} (${service.computer_name})`,
        `as ${service.runs_as}${service.workspace_name ? ` in ${service.workspace_name}` : ""}`,
        `command: ${service.command}`,
        service.dir ? `folder: ${service.dir}` : "",
        service.address ? `reached at ${service.address}` : "",
        service.health_check != "none" ? `health: ${service.health_check}${service.health_target ? ` ${service.health_target}` : ""}` : "",
        `restart: ${service.restart_policy}`,
        service.restart_count ? `restarted ${service.restart_count} times` : "",
        service.pid ? `pid ${service.pid}` : "",
        service.exit_code !== null && service.exit_code !== undefined && !service.pid ? `last exit code ${service.exit_code}` : "",
        service.last_error ? `last error: ${service.last_error}` : "",
    ];

    return parts.filter(Boolean).join("; ");
}
