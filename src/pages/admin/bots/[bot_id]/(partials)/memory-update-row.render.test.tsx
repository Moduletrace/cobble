import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { BotMemoryUpdateEdit } from "@/src/types";
import MemoryUpdateRow from "./memory-update-row";
import MessageMemoryChip from "./message-memory-chip";

function render(edit: BotMemoryUpdateEdit) {
    return renderToStaticMarkup(<MemoryUpdateRow edit={edit} busy={false} disabled={false} onUndo={() => {}} />);
}

test("a change shows its layer, the user's words and Undo, until it is undone", () => {
    const edit = { action: "replace", scope: "core", old: "Cites nothing.", text: "Cites **sources**.", quote: "always cite sources" } as const;
    const html = render(edit);

    expect(html).toContain("This bot, for everyone and in every workspace");
    expect(html).toContain("Was: Cites nothing.");
    expect(html).toContain("always cite sources");
    expect(html).not.toContain("**");
    expect(html).toContain("Undo this change");
    expect(render({ ...edit, undone: true })).not.toContain("Undo this change");
});

test("the chip reads nothing until it is opened", () => {
    expect(renderToStaticMarkup(<MessageMemoryChip memory_update_id={4} />)).toContain("Memory updated");
});
