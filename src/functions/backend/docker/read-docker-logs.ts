import { AppData } from "@/src/data/app-data";
import demuxDockerLogs from "./demux-docker-logs";

type Params = {
    /** The container's id or name. */
    container: string;
    /** How many of its last lines. */
    tail: number;
};

/**
 * The end of a container's log (stdout and stderr, with docker's
 * timestamps), read raw from the engine since it isn't JSON. Empty for a
 * container docker doesn't have.
 */
export default async function readDockerLogs({ container, tail }: Params) {
    const res = await fetch(
        `http://docker/containers/${encodeURIComponent(container)}/logs?stdout=1&stderr=1&timestamps=1&tail=${Math.max(1, tail)}`,
        {
            unix: process.env.DOCKER_SOCKET || AppData.DockerSocketPath,
            signal: AbortSignal.timeout(30 * 1000),
        },
    );

    if (res.status == 404) return "";

    if (!res.ok) throw new Error(`Couldn't read its log: ${await res.text()}`);

    return demuxDockerLogs({ bytes: new Uint8Array(await res.arrayBuffer()) });
}
