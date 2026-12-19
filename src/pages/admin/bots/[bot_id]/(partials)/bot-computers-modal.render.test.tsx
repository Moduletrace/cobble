import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { AppContext } from "@/src/pages/__root";
import type { AppContextObject, ComputerWithStatus } from "@/src/types";
import { BotComputersContext } from "../(data)/bot-computers-context";
import BotComputerList from "./bot-computer-list";
import BotComputersModal from "./bot-computers-modal";

function emptyMenu({ types, coordinator = false }: { types: string[]; coordinator?: boolean }) {
    const pageProps = { user_types: types.map((user_type) => ({ user_type })) };

    return renderToString(
        <AppContext.Provider value={{ pageProps } as AppContextObject}>
            <BotComputersModal
                bot={{ id: 2, name: "Inbox", kind: coordinator ? "coordinator" : "worker" }}
                menu
            />
        </AppContext.Provider>,
    );
}

const computers: ComputerWithStatus[] = [
    { id: 1, name: "Main", direct_access: 1 },
    { id: 2, name: "Shared", direct_access: 0 },
];

function list({ manage }: { manage?: "bot" | "workspace" }) {
    const value = {
        computers,
        switchComputer: async () => {},
        changeAccess: async () => {},
        openComputer: () => {},
        closeComputer: () => {},
    };

    return renderToString(
        <BotComputersContext.Provider value={value}>
            <BotComputerList name="Inbox" can_switch manage={manage} />
        </BotComputersContext.Provider>,
    );
}

describe("Conversation computers", () => {
    test("only a crew manager can add the first computer to a worker", () => {
        expect(emptyMenu({ types: ["admin"] })).toContain("Add computer");
        expect(emptyMenu({ types: ["member"] })).toBe("");
        expect(emptyMenu({ types: ["admin", "read_only"] })).toBe("");
        expect(emptyMenu({ types: ["super_admin"], coordinator: true })).toBe("");
    });

    test("direct access can be removed while inherited access stays usable", () => {
        const html = list({ manage: "bot" });

        expect(html).toContain('title="Remove Main"');
        expect(html).toContain("From a workspace");
        expect(html).not.toContain('title="Remove Shared"');
        expect(html).toContain('title="Open Shared"');
        expect(html).toContain('aria-checked="true"');
    });

    test("the workspace manages its own links independently of direct grants", () => {
        const html = list({ manage: "workspace" });

        expect(html).toContain('title="Remove Shared"');
        expect(html).not.toContain("From a workspace");
    });

    test("switching alone grants no removal controls", () => {
        const html = list({});

        expect(html).toContain('role="radio"');
        expect(html).not.toContain('title="Remove');
    });
});
