import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import withSshClient from "./with-ssh-client";
import replaceSshFile from "./replace-ssh-file";
import runSshCommand from "./run-ssh-command";
import shellQuote from "@/src/utils/shell-quote";
import type { SshTarget } from "@/src/functions/backend/db/computers/grab-computer-target";

type StreamParams = {
    computer: {
        ssh: SshTarget;
        computer_id?: number;
    };
    path: string;
    /**
     * Web stream of the file's bytes (a stored file's `.stream()`), so
     * nothing is held in memory however large the file is.
     */
    content: ReadableStream;
    /**
     * The size the stream carries, named in the answer.
     */
    size: number;
    mode?: number;
    signal?: AbortSignal;
};

type Params = {
    computer: {
        ssh: SshTarget;
        computer_id?: number;
    };
    path: string;
    content: string | Buffer;
    mode?: number;
    signal?: AbortSignal;
};

/**
 * Writes a file to an SSH server via SFTP, ensuring parent directories exist
 * (via mkdir -p) and performing an atomic rename.
 */
async function ensureParent({ computer, filePath, signal }: { computer: Params["computer"]; filePath: string; signal?: AbortSignal }) {
    const parentDir = path.posix.dirname(filePath);

    if (parentDir && parentDir !== "." && parentDir !== "/") {
        await runSshCommand({
            computer,
            command: `mkdir -p -- ${shellQuote({ text: parentDir })}`,
            timeout_ms: 15_000,
            signal,
        });
    }
}

function tempPath({ filePath }: { filePath: string }) {
    return `${filePath}.tmp.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * The SFTP methods this file uses beyond `SftpLike` (exported from
 * replace-ssh-file.ts): creating streams, chmod and whole-buffer write.
 */
type SftpForWrite = Pick<
    import("ssh2").SFTPWrapper,
    "chmod" | "createWriteStream" | "writeFile"
> & import("./replace-ssh-file").SftpLike;

const chmodAndReplace = ({
    sftp,
    tmpPath,
    filePath,
    mode,
    on_error,
    done,
}: {
    sftp: SftpForWrite;
    tmpPath: string;
    filePath: string;
    mode?: number;
    on_error: (error: Error) => void;
    done: () => void;
}) => {
    const replace = () => {
        replaceSshFile({ sftp, from: tmpPath, to: filePath }).then(done, on_error);
    };

    if (mode != null) {
        sftp.chmod(tmpPath, mode, (error) => {
            if (error) return on_error(error);
            replace();
        });
    } else {
        replace();
    }
};

export default async function writeSshFile({
    computer,
    path: filePath,
    content,
    mode,
    signal,
}: Params): Promise<{ ok: boolean; size: number }> {
    const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");

    await ensureParent({ computer, filePath, signal });

    const tmpPath = tempPath({ filePath });

    return withSshClient({
        computer,
        signal,
        action: `write ${filePath}`,
        use: (client) =>
            new Promise<{ ok: boolean; size: number }>((resolve, reject) => {
                client.sftp((err, sftp) => {
                    if (err) return reject(err);

                    const fail = (error: Error) => sftp.unlink(tmpPath, () => reject(error));

                    sftp.writeFile(tmpPath, bytes, (writeErr) => {
                        if (writeErr) return fail(writeErr);

                        chmodAndReplace({
                            sftp,
                            tmpPath,
                            filePath,
                            mode,
                            on_error: fail,
                            done: () => resolve({ ok: true, size: bytes.length }),
                        });
                    });
                });
            }),
    });
}

/**
 * The streamed form of `writeSshFile`: the bytes pass straight into
 * SFTP, so a file of any size costs no memory here either.
 */
export async function writeSshFileStream({ computer, path: filePath, content, size, mode, signal }: StreamParams): Promise<{ ok: boolean; size: number }> {
    await ensureParent({ computer, filePath, signal });

    const tmpPath = tempPath({ filePath });

    return withSshClient({
        computer,
        signal,
        action: `write ${filePath}`,
        use: (client) =>
            new Promise<{ ok: boolean; size: number }>((resolve, reject) => {
                client.sftp((err, sftp) => {
                    if (err) return reject(err);

                    const fail = (error: Error) => sftp.unlink(tmpPath, () => reject(error));
                    const out = sftp.createWriteStream(tmpPath);

                    out.on("error", fail);
                    pipeline(Readable.fromWeb(content as any), out)
                        .then(() => {
                            chmodAndReplace({ sftp, tmpPath, filePath, mode, on_error: fail, done: () => resolve({ ok: true, size }) });
                        })
                        .catch((error) => fail(error instanceof Error ? error : new Error(String(error))));
                });
            }),
    });
}
