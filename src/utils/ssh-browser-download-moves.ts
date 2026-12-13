import path from "path";

type Params = {
    /**
     * A browser tool's result.
     */
    text: string;
    /**
     * Playwright MCP's output folder on the server, where it saves downloads.
     */
    output_dir: string;
    /**
     * The run's downloads folder (`~/downloads`).
     */
    downloads_dir: string;
};

export type SshBrowserDownloadMove = { from: string; to: string };

/**
 * The downloads an SSH computer's Playwright MCP reported finishing
 * (`- Downloaded file <name> to "<path>"`) into its own output folder, each
 * with where it goes in the run's downloads folder, and the result with
 * those lines naming the new place. Names are only the file's own base
 * name and only a file inside the output folder moves, so a crafted path
 * can't lead outside either.
 */
export default function sshBrowserDownloadMoves({ text, output_dir, downloads_dir }: Params) {
    const dir = output_dir.replace(/\/+$/, "");
    const moves: SshBrowserDownloadMove[] = [];

    const next = text
        .split("\n")
        .map((line) => {
            const match = line.match(/^- Downloaded file (.+) to "([^"\n]+)"$/);

            const from = match ? path.posix.normalize(match[2]!) : "";

            if (!match || !from.startsWith(`${dir}/`)) return line;

            const name = path.posix.basename(from).replace(/^download-/, "") || "download.bin";
            const to = path.posix.join(downloads_dir, name);

            moves.push({ from, to });

            return `- Downloaded file ${match[1]} to "${to}"`;
        })
        .join("\n");

    return { text: next, moves };
}
