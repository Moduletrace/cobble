import { AppData } from "@/src/data/app-data";
import expandDockerfileHeredocs from "@/src/utils/expand-dockerfile-heredocs";
import tarSingleFile from "@/src/utils/tar-single-file";
import dockerRequest from "./docker-request";

type Params = {
    /** The tag it is built under, e.g. `cobble-container-api:3f2a...`. */
    tag: string;
    dockerfile: string;
    /**
     * Build again from nothing: pull its base image anew and use no cache
     * (Recreate).
     */
    fresh?: boolean;
};

type BuildLine = { stream?: string; status?: string; error?: string; errorDetail?: { message?: string } };

/**
 * Builds an image from a Dockerfile alone (no other files beside it)
 * through docker's `/build`, waiting for the whole build. Heredocs are
 * rewritten first (`expandDockerfileHeredocs`): that builder drops them. Returns the end
 * of its output; throws with the build's own error and that output when
 * it fails.
 */
export default async function buildDockerImage({ tag, dockerfile, fresh }: Params) {
    const expanded = expandDockerfileHeredocs({ dockerfile });
    const res = await dockerRequest<string>({
        method: "POST",
        path: `/build`,
        query: { t: tag, rm: 1, forcerm: 1, pull: fresh ? 1 : undefined, nocache: fresh ? 1 : undefined },
        raw_body: { data: tarSingleFile({ name: "Dockerfile", content: expanded.dockerfile }), content_type: "application/x-tar" },
        timeout_ms: AppData.CustomContainerBuildTimeoutMs,
    });

    const raw = typeof res.data == "string" ? res.data : res.message || "";
    const lines = raw
        .split("\n")
        .map((line) => {
            try {
                return JSON.parse(line) as BuildLine;
            } catch {
                return null;
            }
        })
        .filter((line): line is BuildLine => Boolean(line));
    const joined = lines
        .map((line) => line.stream || (line.status ? `${line.status}\n` : "") || (line.error ? `${line.error}\n` : ""))
        .join("");
    const output = keepEnds({
        text: expanded.rewritten.reduce(
            (text, { line, original }) => text.split(line).join(`${original}  (its heredoc written out)`),
            stripAnsi(joined),
        ),
    });
    const failed = lines.find((line) => line.error || line.errorDetail?.message);

    if (!res.ok || failed) {
        const reason = failed?.errorDetail?.message || failed?.error || res.message || `HTTP ${res.status}`;
        const error = new Error(`The build failed: ${reason}`) as Error & { build_log?: string };

        error.build_log = output || keepEnds({ text: stripAnsi(raw) });
        throw error;
    }

    return output;
}

/**
 * Terminal colour codes npm and friends write into the build output.
 */
function stripAnsi(text: string) {
    return text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, "");
}

/**
 * The build output kept whole up to `AppData.CustomContainerBuildLogChars`;
 * past it, its start and (mostly) its end, where a failure is.
 */
function keepEnds({ text }: { text: string }) {
    const max = AppData.CustomContainerBuildLogChars;

    if (text.length <= max) return text;

    const head = Math.floor(max / 5);
    const tail = max - head;

    return `${text.slice(0, head)}\n\n[... ${text.length - max} characters of build output cut ...]\n\n${text.slice(-tail)}`;
}
