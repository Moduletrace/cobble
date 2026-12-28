import { AppData } from "@/src/data/app-data";
import type { ComputerRunAs } from "@/src/utils/computer-work-dirs";
import formatBytes from "@/src/utils/format-bytes";
import computerFetch, { type ComputerApi } from "./computer-fetch";
import computerRunAsQuery from "./computer-run-as-query";
import { writeSshFileStream } from "./ssh/write-ssh-file";
import writeComputerFile from "./write-computer-file";

type Params = {
    computer: ComputerApi;
    /**
     * Absolute destination; missing folders are created.
     */
    path: string;
    /**
     * Makes a fresh stream of the file's bytes (a stored file's
     * `.stream()`), sent raw: nothing is held in memory however large the
     * file is. A factory because the buffered fallback re-reads from the
     * start after the streamed attempt was consumed.
     */
    content: () => ReadableStream;
    /**
     * The size the stream carries, named in the SSH answer (a docker
     * computer's agent stats the file it wrote).
     */
    size: number;
    /**
     * Permission bits for the written file (0644 on a docker computer
     * when left out).
     */
    mode?: number;
    /**
     * Written by a worker's own account (`ComputerRunDirs.run_as`).
     */
    run_as?: ComputerRunAs | null;
    signal?: AbortSignal;
};

/**
 * Streams a file onto a computer (`POST /api/files/write-stream` on a
 * docker computer, an SFTP stream on an SSH one). The one size guard
 * is the caller's: the workspace quota, checked before sending.
 *
 * A computer still running an older agent has no write-stream route and
 * answers 404: fall back to the buffered write (`writeComputerFile`),
 * which that agent does have, up to what its body limit can carry - past
 * that, say the computer needs rebuilding rather than buffering forever.
 */
export default async function uploadComputerFile({ computer, path, content, size, mode, run_as, signal }: Params): Promise<{ ok: boolean; size: number }> {
    if (computer.connection === "ssh") {
        return writeSshFileStream({ computer, path, content: content(), size, mode, signal });
    }

    /**
     * The mode is always sent: the agent reads a missing one as 0, which
     * left the file with no permissions at all.
     */
    const query = `path=${encodeURIComponent(path)}&mode=${mode ?? 0o644}${computerRunAsQuery({ run_as })}`;
    const res = await computerFetch({
        computer,
        path: `/api/files/write-stream?${query}`,
        init: {
            method: "POST",
            headers: { "content-type": "application/octet-stream" },
            body: content() as any,
            // A streamed request body, which fetch wants declared.
            duplex: "half",
        } as RequestInit,
        // No fixed timeout: a large file streams for as long as it takes;
        // the caller's signal (a stopped run) still ends it.
        timeout_ms: null,
        signal,
    });
    const json: any = await res.json().catch(() => ({}));

    if (res.status == 404) {
        return writeBufferedFallback({ computer, path, content, size, mode, run_as, signal });
    }

    if (!res.ok) throw new Error(`The computer refused to write ${path}: ${json?.error || res.status}`);

    return { ok: true, size: json?.size ?? size };
}

async function writeBufferedFallback({ computer, path, content, size, mode, run_as, signal }: Params): Promise<{ ok: boolean; size: number }> {
    const max = AppData.ComputerBufferedWriteMaxBytes;
    const too_big = ({ bytes }: { bytes: number }) =>
        new Error(
            `The computer refused to write ${path}: it runs an older agent without streamed writes, and this file (${formatBytes({ bytes })}) is over the ${formatBytes({ bytes: max })} the old route can carry. Rebuild the computer onto the current image to receive it.`,
        );

    if (size > max) throw too_big({ bytes: size });

    const bytes = Buffer.from(await new Response(content()).arrayBuffer());

    if (bytes.length > max) throw too_big({ bytes: bytes.length });

    return writeComputerFile({ computer, path, content: bytes, mode, run_as, signal });
}
