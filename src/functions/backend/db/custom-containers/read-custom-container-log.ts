import { AppData } from "@/src/data/app-data";
import readDockerLogs from "@/src/functions/backend/docker/read-docker-logs";
import { customContainerName } from "@/src/utils/custom-container-config";
import redactSecrets from "@/src/utils/redact-secrets";
import { grabCustomContainer } from "./grab-custom-containers";
import resolveContainerEnv from "./resolve-container-env";

type Params = {
    container_id: number | string;
    /** How many of its last lines, at most `AppData.CustomContainerLogTailLines`. */
    lines?: number;
    /**
     * `build`: only its last build's whole output (what a bot reads to fix
     * a failed build); `container`: only the running container's log;
     * `all` (default): both.
     */
    part?: "all" | "build" | "container";
};

/**
 * The end of a custom container's log, its env values redacted, after
 * the end of its last build for one built from a Dockerfile. Callers
 * check who may read it.
 */
export default async function readCustomContainerLog({ container_id, lines = AppData.CustomContainerLogTailLines, part = "all" }: Params) {
    const { data, view, row } = await grabCustomContainer({ container_id });
    const { env } = await resolveContainerEnv({ refs: data.env });
    const built = data.source == "dockerfile" && row.build_log ? row.build_log.trim() : "";
    const run = part == "build" ? "" : await readDockerLogs({
        container: customContainerName({ slug: data.slug }),
        tail: Math.min(Math.max(1, Number(lines) || 1), AppData.CustomContainerLogTailLines),
    }).catch(() => "");
    const text =
        part == "build"
            ? built || (data.source == "dockerfile" ? "(no build output recorded yet)" : "(it isn't built from a Dockerfile: its image is pulled)")
            : part == "container" || !built
              ? run.slice(-AppData.CustomContainerLogTailChars)
              : `--- Last build ---\n${built}\n\n--- Container ---\n${run.slice(-AppData.CustomContainerLogTailChars)}`;

    return {
        container: view,
        log: redactSecrets({
            text,
            secrets: Object.entries(env).map(([key, value]) => ({ key, value })),
        }),
    };
}
