import { createWriteStream } from "node:fs";
import { chown, mkdir, rename, stat, unlink } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { AgentConfig } from "./config";
import queryPath from "./query-path";
import queryRunAs from "./query-run-as";
import requestRunUser from "./request-run-user";
import sendJson from "./send-json";
import writeFileAs from "./write-file-as";

/**
 * `POST /api/files/write-stream?path=&mode=&run_as_bot_id=...`: the raw
 * request body is the file's bytes, streamed to a temporary file and
 * renamed over the target, so a file of any size costs no memory on
 * either side (`export_file` of a bot's own files; the workspace quota
 * is the only size guard, checked by the app before it sends). `mode`
 * in the query is the file's permission bits as a number (e.g. 384 for
 * 0600). With `run_as_*`, written by that worker bot's own account
 * (`writeFileAs`, the request piped into its input).
 */
export default async function handleFileWriteStream({ req, res }: { req: IncomingMessage; res: ServerResponse }) {
    const file = queryPath({ req });

    if (!file) return sendJson({ res, status: 400, body: { error: "Give an absolute path." } });

    const mode_value = Number(new URL(req.url || "/", "http://agent").searchParams.get("mode"));
    const mode = Number.isInteger(mode_value) ? mode_value & 0o777 : 0o644;

    const run_user = await requestRunUser({ res, run_as: queryRunAs({ req }) });

    if (run_user === undefined) return;

    try {
        if (run_user) {
            await writeFileAs({ run_user, file, source: req, mode });
        } else {
            await makeOwnedDirs({ dir: path.posix.dirname(file) });

            const temp = `${file}.cobble-${process.pid}-${Date.now()}`;

            try {
                await pipeline(req, createWriteStream(temp, { mode }));
                await chown(temp, AgentConfig.Uid, AgentConfig.Gid);
                await rename(temp, file);
            } catch (error) {
                await unlink(temp).catch(() => {});
                throw error;
            }
        }
    } catch (error: any) {
        return sendJson({ res, status: 403, body: { error: String(error?.message || error) } });
    }

    const written = await stat(file).catch(() => null);

    sendJson({ res, body: { ok: true, size: written?.size || 0 } });
}

/**
 * Creates a folder and its missing parents, each new one owned by the
 * computer's user.
 */
async function makeOwnedDirs({ dir }: { dir: string }) {
    const created = await mkdir(dir, { recursive: true });

    if (!created) return;

    let current = dir;

    while (current.length >= created.length) {
        await chown(current, AgentConfig.Uid, AgentConfig.Gid).catch(() => {});
        current = path.posix.dirname(current);
    }
}
