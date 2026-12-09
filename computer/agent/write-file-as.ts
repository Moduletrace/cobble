import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
import commandArgv from "./command-argv";
import type { RunUser } from "./run-user-for";
import workerEnv from "./worker-env";

/**
 * Streams its input to a temporary file beside the target, then
 * renames it over, creating the folders first.
 */
const WriteScript = `
const fs = require("fs"), path = require("path");
const [file, mode] = [process.argv[1], parseInt(process.argv[2], 8)];
fs.mkdirSync(path.dirname(file), { recursive: true });
const temp = file + ".cobble-" + process.pid + "-" + Date.now();
const out = fs.createWriteStream(temp, { mode });
process.stdin.pipe(out);
out.on("finish", () => {
    fs.chmodSync(temp, mode);
    fs.renameSync(temp, file);
});
out.on("error", (error) => { console.error(error); try { fs.unlinkSync(temp); } catch {} process.exit(1); });
`;

/**
 * Writes a whole file as a worker's account, by a process running as it,
 * so its permissions decide where it may write: never as root, which
 * would follow a link the worker left in its folder to anywhere. The
 * content comes from `source`, piped into the child's input.
 */
export default function writeFileAs({
    run_user,
    file,
    source,
    mode,
}: {
    run_user: RunUser;
    file: string;
    source: Readable;
    mode: number;
}) {
    return new Promise<void>((resolve, reject) => {
        const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;
        const argv = commandArgv({
            command: `exec ${quoted(process.execPath)} -e ${quoted(WriteScript)} ${quoted(file)} ${mode.toString(8)}`,
            as: { uid: run_user.uid, gid: run_user.gid },
        });
        const child = spawn(argv.file, argv.args, { cwd: "/", env: workerEnv({ run_user }), stdio: ["pipe", "ignore", "pipe"] });
        const errors: Buffer[] = [];
        let settled = false;
        /**
         * No fixed cap: a streamed write can legitimately run long. The
         * request's own abort ends the source, which fails the write.
         */
        let timer: ReturnType<typeof setTimeout>;
        const fail = (error: unknown) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(error);
        };
        timer = setTimeout(() => {
            child.kill("SIGKILL");
            fail(new Error(`Couldn't write ${file}: timed out`));
        }, 10 * 60_000);

        child.stderr?.on("data", (chunk) => errors.push(chunk));
        child.on("error", fail);
        child.on("exit", (code) => {
            clearTimeout(timer);

            if (settled) return;
            settled = true;

            if (code == 0) return resolve();

            const text = Buffer.concat(errors).toString("utf8");
            const reason = /EACCES|EPERM/.test(text)
                ? "permission denied"
                : text.match(/Error: ([^\n]+)/)?.[1] || `exit ${code}`;

            reject(new Error(`Couldn't write ${file}: ${reason}`));
        });

        source.on("error", (error) => {
            child.kill("SIGKILL");
            fail(error);
        });
        source.pipe(child.stdin!, { end: true });
    });
}
