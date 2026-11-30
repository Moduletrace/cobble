import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type {
    AppContextObject,
    BotWithLastMessage,
    PagePropsType,
    WorkspaceWithActivity,
} from "@/src/types";
import { AppContext } from "@/src/pages/__root";
import { CrewBotsContext } from "../(data)/crew-bots-context";
import { CrewWorkspacesContext } from "../(data)/crew-workspaces-context";
import BotPanel from "./bot-panel";
import CrewAttentionTab from "./crew-attention-tab";

const coordinator = { id: 1, name: "Coordinator", kind: "coordinator", face: "idle" } as BotWithLastMessage;

const crew = [
    coordinator,
    { id: 2, name: "Inbox", kind: "worker", face: "needs-you", status_line: "Waiting on you", face_workspace_id: 5 },
    { id: 3, name: "Draft", kind: "worker", face: "needs-you", status_line: "Waiting on you", face_workspace_id: null },
    { id: 4, name: "Shelf", kind: "worker", face: "working", status_line: "Working on a task", face_workspace_id: null },
    { id: 6, name: "Quiet", kind: "worker", face: "idle" },
] as BotWithLastMessage[];

const workspaces = [{ id: 5, name: "Moduletrace LTD" }] as WorkspaceWithActivity[];

const pageProps: PagePropsType = {
    url: { pathname: "/admin/bots/1" } as PagePropsType["url"],
    user_types: [{ user_type: "super_admin" }] as PagePropsType["user_types"],
};

function render({ bots = crew }: { bots?: BotWithLastMessage[] } = {}) {
    return renderToString(
        <AppContext.Provider value={{ pageProps } as AppContextObject}>
            <CrewBotsContext.Provider value={bots}>
                <CrewWorkspacesContext.Provider value={workspaces}>
                    <CrewAttentionTab />
                </CrewWorkspacesContext.Provider>
            </CrewBotsContext.Provider>
        </AppContext.Provider>,
    );
}

describe("CrewAttentionTab", () => {
    test("links each bot to the chat it needs the user in", () => {
        const html = render();

        expect(html).toContain(`href="/admin/workspaces/5/bots/2"`);
        expect(html).toContain("In Moduletrace LTD");
        expect(html).toContain(`href="/admin/bots/3"`);
        expect(html).toContain(`href="/admin/bots/4"`);
        expect(html).not.toContain("Quiet");
        expect(html).toContain("Needs you (2)");
        expect(html).toContain("Working (1)");
    });

    test("in a workspace it waits for the whole crew instead of listing the page's", () => {
        const html = renderToString(
            <AppContext.Provider value={{ pageProps } as AppContextObject}>
                <CrewBotsContext.Provider value={crew}>
                    <CrewWorkspacesContext.Provider value={workspaces}>
                        <CrewAttentionTab workspace_id={5} />
                    </CrewWorkspacesContext.Provider>
                </CrewBotsContext.Provider>
            </AppContext.Provider>,
        );

        expect(html).not.toContain("Needs you (");
    });

    test("says so when nothing needs the user", () => {
        expect(render({ bots: [coordinator] })).toContain("Nothing needs you");
    });
});

describe("BotPanel's Crew tab", () => {
    test("only the coordinator's panel has it", () => {
        const panel = (bot: BotWithLastMessage) =>
            renderToString(
                <AppContext.Provider value={{ pageProps } as AppContextObject}>
                    <BotPanel bot={bot} open={false} on_open={() => {}} on_close={() => {}} />
                </AppContext.Provider>,
            );

        expect(panel(coordinator)).toContain(">Crew<");
        expect(panel(crew[1] as BotWithLastMessage)).not.toContain(">Crew<");
    });
});
