import { describe, expect, test } from "bun:test";
import sshBrowserDownloadMoves from "./ssh-browser-download-moves";

const output_dir = "/home/ann/.cobble/browser/output";
const downloads_dir = "/home/ann/downloads";

describe("sshBrowserDownloadMoves", () => {
    test("moves a finished download into the downloads folder", () => {
        const { text, moves } = sshBrowserDownloadMoves({
            text: `### Events\n- Downloaded file report.pdf to "${output_dir}/report-1700000000.pdf"`,
            output_dir,
            downloads_dir,
        });

        expect(moves).toEqual([{ from: `${output_dir}/report-1700000000.pdf`, to: `${downloads_dir}/report-1700000000.pdf` }]);
        expect(text).toBe(`### Events\n- Downloaded file report.pdf to "${downloads_dir}/report-1700000000.pdf"`);
    });

    test("leaves a download saved elsewhere alone", () => {
        const line = `- Downloaded file a.txt to "/home/ann/a.txt"`;
        const { text, moves } = sshBrowserDownloadMoves({ text: line, output_dir, downloads_dir });

        expect(moves).toEqual([]);
        expect(text).toBe(line);
    });

    test("never moves a file from outside the output folder", () => {
        const { moves } = sshBrowserDownloadMoves({
            text: `- Downloaded file x to "${output_dir}/../../etc/x"`,
            output_dir,
            downloads_dir,
        });

        expect(moves).toEqual([]);
    });
});
