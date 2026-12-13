import path from "path";
import { AppData } from "@/src/data/app-data";
import runSshCommand from "@/src/functions/backend/computers/ssh/run-ssh-command";
import type { SshTarget } from "@/src/functions/backend/db/computers/grab-computer-target";
import browserOutputText from "@/src/utils/browser-output-text";
import shellQuote from "@/src/utils/shell-quote";
import sshBrowserDownloadMoves from "@/src/utils/ssh-browser-download-moves";
import type { HarnessTool } from "../../types";

type Params = {
    tool: HarnessTool;
    computer: { ssh: SshTarget; computer_id: number };
    /**
     * The SSH user's home, where the run works.
     */
    home: string;
};

/**
 * An SSH computer's browser tool, its result tidied like a Docker
 * computer's (`withBrowserOutputs`): links into Playwright MCP's own output
 * folder become the tool that reads them (`browserOutputText`), and
 * finished downloads, which it saves there, move into `~/downloads`, where
 * the shell and `import_file` find them (`sshBrowserDownloadMoves`).
 */
export default function withSshBrowserOutputs({ tool, computer, home }: Params): HarnessTool {
    const output_dir = path.posix.join(home, AppData.SshBrowserDir, "output");
    const downloads_dir = path.posix.join(home, AppData.ComputerDownloadsFolder);

    return {
        ...tool,
        run: async ({ args, signal }) => {
            const output = await tool.run({ args, signal });
            const raw = typeof output == "string" ? output : output.text;
            const { text: moved_text, moves } = sshBrowserDownloadMoves({ text: raw, output_dir, downloads_dir });
            let text = browserOutputText({ text: moved_text, output_dir });

            if (moves.length) {
                const command = [
                    `mkdir -p ${shellQuote({ text: downloads_dir })}`,
                    ...moves.map(({ from, to }) => `mv -f ${shellQuote({ text: from })} ${shellQuote({ text: to })}`),
                ].join(" && ");
                const result = await runSshCommand({ computer, command, timeout_ms: 30_000, signal }).catch((error: Error) => ({
                    output: error.message,
                    exit_code: 1,
                }));

                if (result.exit_code) {
                    text += `\n\nMoving the download into ${downloads_dir} failed: ${result.output.trim().slice(0, 500)}`;
                }
            }

            return typeof output == "string" ? text : { ...output, text };
        },
    };
}
