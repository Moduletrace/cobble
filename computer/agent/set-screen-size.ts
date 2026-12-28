import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { AgentConfig } from "./config";
import userEnv from "./user-env";

const run = promisify(execFile);

/**
 * Xvnc's one output.
 */
const Output = "VNC-0";

/**
 * Changes the running screen's size. Xvnc takes any size, but only as a
 * mode of its output, so one is made first (it stays from an earlier time,
 * and making it again fails harmlessly).
 */
export default async function setScreenSize({ width, height }: { width: number; height: number }) {
    const xrandr = (args: string[]) =>
        run("xrandr", args, { env: userEnv(), uid: AgentConfig.Uid, gid: AgentConfig.Gid, timeout: 5000 });
    const mode = `cobble-${width}x${height}`;
    const [w, h] = [String(width), String(height)];

    await xrandr(["--newmode", mode, "0", w, w, w, w, h, h, h, h]).catch(() => undefined);
    await xrandr(["--addmode", Output, mode]);
    await xrandr(["--output", Output, "--mode", mode]);
}
