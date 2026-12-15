import grabComputerTarget from "@/src/functions/backend/db/computers/grab-computer-target";
import AppError from "@/src/utils/app-error";
import parseSshBrowserProbe from "@/src/utils/parse-ssh-browser-probe";
import runSshBrowserScript from "./run-ssh-browser-script";

type Params = {
    computer_id: number;
};

/**
 * Looks at an SSH server for what its browser can run on
 * (`sshBrowserScript`'s `probe`): the browsers installed there, the
 * virtual screen, and the command root runs when something is missing.
 * Changes nothing on the server or the computer's row.
 */
export default async function probeSshBrowser({ computer_id }: Params) {
    const target = await grabComputerTarget({ computer_id });

    if (!target?.ready || target.connection != "ssh") {
        throw new AppError("This isn't an SSH computer with a host and user.");
    }

    const { output } = await runSshBrowserScript({ computer: { ssh: target.ssh, computer_id }, mode: "probe" });
    const probe = parseSshBrowserProbe({ output });

    if (!probe.report) {
        throw new AppError(`The server didn't finish looking (is bash installed?).\n${output.slice(-1000)}`);
    }

    return probe;
}
