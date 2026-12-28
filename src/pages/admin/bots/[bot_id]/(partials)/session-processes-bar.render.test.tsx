import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type { BotProcessView } from "@/src/types";
import SessionProcessesBar from "./session-processes-bar";

const process: BotProcessView = {
    id: 7,
    title: "Rendering the intro",
    command: "blender -b intro.blend -a",
    status: "running",
    exit_code: null,
    started_at: Date.now() - 125_000,
    finished_at: null,
    computer_name: "Studio",
    workspace_name: null,
};

const render = (processes: BotProcessView[]) =>
    renderToString(<SessionProcessesBar processes={processes} onChanged={() => {}} />).replace(/<!-- -->/g, "");

describe("SessionProcessesBar", () => {
    test("names a running process and how long it has run", () => {
        const html = render([process]);

        expect(html).toContain("Rendering the intro");
        expect(html).toContain("Running for 2m 5s");
    });

    test("counts and names several, and shows nothing once they ended", () => {
        const html = render([{ ...process, id: 8, title: "Encoding the trailer", started_at: Date.now() - 5000 }, process]);

        expect(html).toContain("2 background processes");
        expect(html).toContain("Encoding the trailer, Rendering the intro");
        expect(html).toContain("Longest 2m 5s");
        expect(render([{ ...process, status: "completed", finished_at: Date.now() }])).not.toContain("Rendering the intro");
    });
});
