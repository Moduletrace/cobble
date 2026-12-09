import { spawn } from "node:child_process";
import { lookup } from "node:dns/promises";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { isIP } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppData } from "@/src/data/app-data";
import dockerRequest from "@/src/functions/backend/docker/docker-request";
import AppError from "@/src/utils/app-error";
import checkBrowserAddress from "@/src/utils/check-browser-address";

type Params = {
    /**
     * The https URL the bot was asked to read.
     */
    url: string;
    signal?: AbortSignal;
};

type DownloadedVideo = {
    data: Uint8Array;
    /**
     * A name the frames tier can show the user, when the URL has one.
     */
    name?: string;
};

/**
 * Is this URL already a video file? Extensions yt-dlp's generic path
 * would also take, but a plain download is one hop and sets no cookies.
 */
const DirectVideoExtension = /\.(mp4|webm|mov|m4v|mkv)(\?.*)?$/i;

/**
 * Gets a video from a URL the bot was given, as bytes `readVideo`
 * watches, without reading a page's HTML into the prompt. A direct
 * media link streams down under the cap; anything else (a watch page,
 * YouTube included) goes through yt-dlp in the app image, one video,
 * nothing interactive, renamed by us, and capped the same way. The
 * address is checked the way a browser URL is (`checkBrowserAddress`),
 * so a bot can't be pointed at the computers' network or this app by a
 * page it was asked to read. The check runs before any request, and
 * pinned addresses are not used after it (the same gap the browser's
 * pinned-IP path accepts - see `assertBrowserUrl`).
 */
export default async function fetchVideoUrl({ url, signal }: Params): Promise<DownloadedVideo> {
    const parsed = parseUrl({ url });

    await assertPublicAddress({ host: parsed.hostname });

    if (DirectVideoExtension.test(parsed.pathname)) {
        return await downloadDirect({ url: parsed.toString(), signal });
    }

    return await downloadWithYtDlp({ url: parsed.toString(), signal });
}

function parseUrl({ url }: { url: string }) {
    let parsed: URL;

    try {
        parsed = new URL(url);
    } catch {
        throw new AppError(`"${url}" isn't a URL. Give a direct video link or a video page link.`);
    }

    if (parsed.protocol != "https:") {
        throw new AppError(`Only https video links can be read. "${url}" is ${parsed.protocol}//.`);
    }

    if (parsed.username || parsed.password) {
        throw new AppError(`A video link with a username or password can't be read.`);
    }

    return parsed;
}

/**
 * Refuses loopback, link-local and the computers' network, exactly as a
 * browser address is refused (`checkBrowserAddress`). Fails closed when
 * the docker network can't be read, as there: without its subnets the
 * computers' own addresses can't be told from a public host's.
 */
async function assertPublicAddress({ host }: { host: string }) {
    const name = host.replace(/^\[|\]$/g, "");
    const addresses = isIP(name)
        ? [name]
        : (await lookup(name, { all: true }).catch(() => [])).map((found) => found.address);

    if (!addresses.length) {
        throw new AppError(`Couldn't find ${name}, so its video can't be downloaded.`);
    }

    const network = await dockerRequest<{ IPAM?: { Config?: { Subnet?: string; Gateway?: string }[] } }>({
        path: `/networks/${encodeURIComponent(AppData.DockerNetworkName)}`,
    }).catch(() => null);

    if (!network?.ok) {
        throw new AppError(`Couldn't check that address against the computers' network. Try again.`);
    }

    const networks = (network.data?.IPAM?.Config ?? [])
        .filter((config) => config.Subnet)
        .map((config) => ({ subnet: config.Subnet, gateway: config.Gateway }));

    for (const address of addresses) {
        const problem = checkBrowserAddress({
            address,
            networks,
            allow_loopback: false,
        });

        if (problem) {
            throw new AppError(`${problem} A video link must be a public https address.`);
        }
    }
}

async function downloadDirect({ url, signal }: { url: string; signal?: AbortSignal }) {
    const res = await fetch(url, {
        signal: withTimeout({ ms: AppData.VideoUrlFetchMs, signal }),
        redirect: "error",
    }).catch((error: unknown) => {
        if (signal?.aborted) throw error;
        throw new AppError(`Couldn't download that video: ${describeFetchError({ error })}`);
    });

    if (!res.ok) {
        throw new AppError(`Couldn't download that video: the server answered HTTP ${res.status}.`);
    }

    const type = (res.headers.get("content-type") || "").toLowerCase();

    if (!type.startsWith("video/") && type != "application/octet-stream") {
        throw new AppError(
            `That link serves ${type || "something that isn't a video"}. Give a direct video link, or the page the video is on.`,
        );
    }

    const bytes = await readCapped({ res, signal });

    return { data: bytes, name: nameFromUrl({ url }) };
}

async function downloadWithYtDlp({ url, signal }: { url: string; signal?: AbortSignal }) {
    const dir = await mkdtemp(join(tmpdir(), "cobble-read-video-"));

    try {
        const out = join(dir, "video.%(ext)s");
        const max_mb = Math.round(AppData.VideoUrlMaxBytes / (1024 * 1024));
        const stderr = await runYtDlp({
            args: [
                "--no-warnings",
                "--no-playlist",
                "--no-interactive",
                "--restrict-filenames",
                "-f",
                "bv*[height<=1080]+ba/b[height<=1080]",
                "--max-filesize",
                `${max_mb}M`,
                "-o",
                out,
                "--",
                url,
            ],
            signal,
        });

        const files = (await readdir(dir)).filter((file) => file.startsWith("video."));

        if (!files.length) {
            throw new AppError(
                `Couldn't get a video from that page. yt-dlp said: ${stderrTail({ stderr }) || "no video was found there"}`,
            );
        }

        const file = files[0]!;
        const data = await readFile(join(dir, file));

        if (data.byteLength > AppData.VideoUrlMaxBytes) {
            throw tooLarge();
        }

        return { data: new Uint8Array(data), name: file.replace(/^video\./, "") };
    } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
}

function runYtDlp({ args, signal }: { args: string[]; signal?: AbortSignal }) {
    return new Promise<string>((resolve, reject) => {
        const child = spawn("yt-dlp", args, { stdio: ["ignore", "ignore", "pipe"] });
        let stderr = "";

        child.stderr.on("data", (chunk) => {
            if (stderr.length < 8192) stderr += String(chunk);
        });
        child.on("error", (error) => reject(error));
        child.on("close", (code) => {
            if (signal?.aborted) {
                reject(signal.reason || new Error("aborted"));
                return;
            }

            if (code == 0) {
                resolve(stderr);
                return;
            }

            reject(new Error(stderrTail({ stderr }) || `yt-dlp exited with ${code}`));
        });

        const timer = setTimeout(() => child.kill("SIGKILL"), AppData.VideoUrlFetchMs);
        timer.unref?.();

        child.on("close", () => clearTimeout(timer));

        if (signal) {
            if (signal.aborted) {
                child.kill("SIGKILL");
            } else {
                signal.addEventListener("abort", () => child.kill("SIGKILL"), { once: true });
            }
        }
    });
}

async function readCapped({ res, signal }: { res: Response; signal?: AbortSignal }) {
    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = res.body?.getReader();

    if (!reader) {
        throw new AppError(`That server sent no body to download.`);
    }

    try {
        for (;;) {
            signal?.throwIfAborted();
            const { done, value } = await reader.read();

            if (done) break;

            total += value.byteLength;

            if (total > AppData.VideoUrlMaxBytes) {
                throw tooLarge();
            }

            chunks.push(value);
        }
    } finally {
        await reader.cancel().catch(() => {});
    }

    const bytes = new Uint8Array(total);
    let offset = 0;

    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }

    return bytes;
}

function withTimeout({ ms, signal }: { ms: number; signal?: AbortSignal }) {
    const timeout = AbortSignal.timeout(ms);

    if (!signal) return timeout;

    const controller = new AbortController();
    const link = (source: AbortSignal) => {
        if (source.aborted) controller.abort(source.reason);
    };

    link(signal);
    link(timeout);
    signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
    timeout.addEventListener("abort", () => controller.abort(timeout.reason), { once: true });

    return controller.signal;
}

function nameFromUrl({ url }: { url: string }) {
    const pathname = (() => {
        try {
            return new URL(url).pathname;
        } catch {
            return "";
        }
    })();
    const name = decodeURIComponent(pathname.split("/").pop() || "").trim();

    return name || undefined;
}

function describeFetchError({ error }: { error: unknown }) {
    if (error instanceof Error) {
        if (error.name == "TimeoutError") return "it took too long to answer.";
        return error.message;
    }

    return "the server didn't answer.";
}

function tooLarge() {
    return new AppError(
        `That video is larger than ${Math.round(AppData.VideoUrlMaxBytes / (1024 * 1024))} MB, the most one read takes. A shorter clip, or trim it on a computer first.`,
    );
}

function stderrTail({ stderr }: { stderr: string }) {
    const lines = stderr
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

    return lines.slice(-3).join(" ");
}
