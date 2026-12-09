import type { ComputerRunAs } from "@/src/utils/computer-work-dirs";
import computerFetch, { type ComputerApi } from "./computer-fetch";
import computerRunAsQuery from "./computer-run-as-query";
import { writeSshFileStream } from "./ssh/write-ssh-file";

type Params = {
    computer: ComputerApi;
    /**
     * Absolute destination; missing folders are created.
     */
    path: string;
    /**
     * The file's bytes as a stream (a stored file's `.stream()`), sent
     * raw: nothing is held in memory however large the file is.
     */
    content: ReadableStream;
    /**
     * The size the stream carries, named in the SSH answer (a docker
     * computer's agent stats the file it wrote).
     */
    size: number;
    /**
     * Permission bits for the written file.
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
 */
export default async function uploadComputerFile({ computer, path, content, size, mode, run_as, signal }: Params): Promise<{ ok: boolean; size: number }> {
    if (computer.connection === "ssh") {
        return writeSshFileStream({ computer, path, content, size, mode, signal });
    }

    const query =
        `path=${encodeURIComponent(path)}` +
        (mode != null ? `&mode=${mode}` : "") +
        computerRunAsQuery({ run_as });
    const res = await computerFetch({
        computer,
        path: `/api/files/write-stream?${query}`,
        init: {
            method: "POST",
            headers: { "content-type": "application/octet-stream" },
            body: content as any,
            // A streamed request body, which fetch wants declared.
            duplex: "half",
        } as RequestInit,
        // No fixed timeout: a large file streams for as long as it takes;
        // the caller's signal (a stopped run) still ends it.
        timeout_ms: null,
        signal,
    });
    const json: any = await res.json().catch(() => ({}));

    if (!res.ok) throw new Error(`The computer refused to write ${path}: ${json?.error || res.status}`);

    return { ok: true, size: json?.size ?? size };
}
