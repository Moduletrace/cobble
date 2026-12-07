import type { InfraProposalAction, InfraProposalKind } from "@/src/dict/infra-proposal-dict";
import type { CustomContainerProposalData } from "@/src/schemas/custom-container-schema";
import type { ServiceProposalData } from "@/src/schemas/service-schema";
import type { ExtensionProposalDetail } from "@/src/types";

type Params = {
    kind: InfraProposalKind;
    action: InfraProposalAction;
    data: ServiceProposalData | CustomContainerProposalData;
    computer_name: string | null;
    /** Whose account a service runs as, in words. */
    runs_as: string | null;
    /** A container's env keys Settings > Environment doesn't set. */
    missing_env: string[];
};

const Labels: Record<string, string> = {
    name: "Name",
    description: "Description",
    command: "Command",
    dir: "Folder",
    port: "Port",
    health_check: "Health check",
    health_target: "What it checks",
    health_timeout_seconds: "Check timeout (seconds)",
    health_failures: "Failures before unhealthy",
    restart_policy: "Restart",
    enabled: "On",
    slug: "Hostname",
    image: "Image",
    volumes: "Volumes",
    published_ports: "Published ports",
    health_command: "Health check",
    health_interval_seconds: "Checked every (seconds)",
    health_retries: "Failures before unhealthy",
    restart_unhealthy: "Restart when unhealthy",
    cpus: "CPUs",
    memory_mb: "Memory (MB)",
    env: "Env (from Settings > Environment)",
    source: "Built from",
    dockerfile: "Dockerfile",
};

const Code = new Set(["command", "dir", "health_target", "slug", "image", "volumes", "published_ports", "health_command", "env", "dockerfile"]);

/**
 * One value as the card writes it: an env reference as `NAME <- KEY`.
 */
function detailText({ key, value }: { key: string; value: unknown }) {
    if (key == "env" && Array.isArray(value)) {
        return value.map((ref: { name: string; key: string }) => (ref.name == ref.key ? ref.name : `${ref.name} <- ${ref.key}`)).join("\n");
    }

    if (key == "volumes" && Array.isArray(value)) {
        return value.map((volume: { name: string; target: string }) => `${volume.name} -> ${volume.target}`).join("\n");
    }

    if (key == "source") return value == "dockerfile" ? "a Dockerfile, built by Cobble" : "an image from a registry";

    if (Array.isArray(value)) return value.join("\n");

    return typeof value == "boolean" ? (value ? "Yes" : "No") : String(value ?? "none");
}

/**
 * The rows of a proposal's card, read from what Confirm would save (for
 * a change only what changes), every command word for word, never the
 * bot's account of it.
 */
export default function describeInfraProposalDetails({ kind, action, data, computer_name, runs_as, missing_env }: Params): ExtensionProposalDetail[] {
    const rows: ExtensionProposalDetail[] = [];

    if (kind == "service" && (action == "create" || action == "delete")) {
        if (computer_name) rows.push({ label: "Computer", value: computer_name });
        if (runs_as && action == "create") rows.push({ label: "Runs as", value: runs_as });
    }

    for (const [key, value] of Object.entries(data)) {
        if (value === undefined || key == "computer_id" || value === "" || (Array.isArray(value) && !value.length)) continue;

        const text = detailText({ key, value });

        rows.push({
            label: Labels[key] || key,
            value: text,
            block: key == "dockerfile" || (Code.has(key) && (text.length > 40 || text.includes("\n"))),
        });
    }

    if (action == "delete") {
        rows.push({
            label: "What stays",
            value:
                kind == "container"
                    ? "Its volumes' folders on the data volume. The container and its built image go."
                    : "Its files. Its process is stopped and its log deleted.",
        });
    }

    if (missing_env.length) {
        rows.push({
            label: "Missing env",
            value: `${missing_env.join(", ")}: set ${missing_env.length == 1 ? "it" : "them"} in Settings > Environment (general) before confirming.`,
        });
    }

    return rows;
}
