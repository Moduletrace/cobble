import { describe, expect, test } from "bun:test";
import type { ConnectorAccountRecord, ConnectorRecord } from "@/src/types";
import type { ConnectorAccountExecutor } from "../../connectors/connector-account-executor";
import type { ConnectorRouterEntry } from "../../connectors/connector-router-entry";
import type { HarnessTool } from "../../types";
import connectorRouterTools from "./connector-router-tools";

const gmail = { id: 1, name: "Gmail", slug: "gmail", app: "gmail" } as ConnectorRecord;
const send = {
    name: "GMAIL_SEND_EMAIL",
    description: "Send an email message.",
    input_schema: { type: "object", properties: { to: {}, subject: {} }, required: ["to"] },
};
const fetchTool = { name: "GMAIL_FETCH_EMAILS", description: "Fetch emails from the inbox.", input_schema: { type: "object" } };

function account({ id, label }: { id: number; label: string }) {
    return { id, label, user_id: 1, owner_name: "" } as ConnectorAccountRecord;
}

function executor({ calls }: { calls: string[] }): ConnectorAccountExecutor {
    return {
        call: async ({ tool, args }) => {
            calls.push(`${tool} ${JSON.stringify(args)}`);
            return `ran ${tool}`;
        },
        close: async () => {},
    };
}

function entries({ calls }: { calls: string[] }): ConnectorRouterEntry[] {
    const work = account({ id: 1, label: "Work" });
    const home = account({ id: 2, label: "Home" });

    return [
        { name: "gmail-work__GMAIL_SEND_EMAIL", tool: send, connector: gmail, account: work, namespace: "gmail-work", executor: executor({ calls }) },
        { name: "gmail-work__GMAIL_FETCH_EMAILS", tool: fetchTool, connector: gmail, account: work, namespace: "gmail-work", executor: executor({ calls }) },
        { name: "gmail-home__GMAIL_SEND_EMAIL", tool: send, connector: gmail, account: home, namespace: "gmail-home", executor: executor({ calls }) },
    ];
}

function find({ tools, name }: { tools: HarnessTool[]; name: string }) {
    return tools.find((tool) => tool.name == name)!;
}

const signal = new AbortController().signal;

describe("connectorRouterTools", () => {
    test("search names every account's tool with what it needs, without running anything", async () => {
        const calls: string[] = [];
        const tools = connectorRouterTools({ entries: entries({ calls }), connectable: [] });
        const text = String(await find({ tools, name: "connectors_search_tools" }).run({ args: { query: "send email" }, signal }));

        expect(text).toContain("gmail-work__GMAIL_SEND_EMAIL: Gmail (Work)");
        expect(text).toContain("gmail-home__GMAIL_SEND_EMAIL: Gmail (Home)");
        expect(text).toContain("Needs: to.");
        expect(calls).toEqual([]);
    });

    test("execute sends a call missing a required argument back unrun", async () => {
        const calls: string[] = [];
        const tools = connectorRouterTools({ entries: entries({ calls }), connectable: [] });
        const execute = find({ tools, name: "connectors_execute" });

        await expect(
            execute.run({ args: { calls: [{ tool: "gmail-work__GMAIL_SEND_EMAIL", arguments: {} }] }, signal }),
        ).rejects.toThrow("Not run (no action spent): to is required");
        expect(calls).toEqual([]);
    });

    test("execute runs a single call given at the top level, arguments as JSON text too", async () => {
        const calls: string[] = [];
        const tools = connectorRouterTools({ entries: entries({ calls }), connectable: [] });
        const execute = find({ tools, name: "connectors_execute" });
        const answer = await execute.run({
            args: { tool: "gmail-work__GMAIL_SEND_EMAIL", arguments: `{"to":"a@b.c"}` },
            signal,
        });

        expect(answer).toBe("ran GMAIL_SEND_EMAIL");
        expect(calls).toEqual([`GMAIL_SEND_EMAIL {"to":"a@b.c"}`]);
    });

    test("a provider name alone is refused when two accounts have it, and taken when one does", async () => {
        const calls: string[] = [];
        const tools = connectorRouterTools({ entries: entries({ calls }), connectable: [] });
        const execute = find({ tools, name: "connectors_execute" });
        const answer = String(
            await execute.run(
                {
                    args: {
                        calls: [
                            { tool: "GMAIL_SEND_EMAIL", arguments: { to: "a@b.c" } },
                            { tool: "GMAIL_FETCH_EMAILS", arguments: {} },
                        ],
                    },
                    signal,
                },
            ),
        );

        expect(answer).toContain("## GMAIL_SEND_EMAIL (failed)\nError: \"GMAIL_SEND_EMAIL\" is in more than one account");
        expect(answer).toContain("## gmail-work__GMAIL_FETCH_EMAILS\nran GMAIL_FETCH_EMAILS");
        expect(calls).toEqual(["GMAIL_FETCH_EMAILS {}"]);
    });

    test("an app with no account asks to connect when run, and connectors_connect puts the card up", async () => {
        const asked: string[] = [];
        const connect = async () => {
            asked.push("gmail");
            return "Connect card [connect:7] is under your reply.";
        };
        const tools = connectorRouterTools({
            entries: [{ name: "gmail__GMAIL_FETCH_EMAILS", tool: fetchTool, connector: gmail, account: null, namespace: "gmail", executor: null, onMissingAccount: connect }],
            connectable: [{ connector: gmail, connect }],
        });

        await expect(
            find({ tools, name: "connectors_execute" }).run({ args: { calls: [{ tool: "gmail__GMAIL_FETCH_EMAILS" }] }, signal }),
        ).rejects.toThrow("[connect:7]");
        expect(await find({ tools, name: "connectors_connect" }).run({ args: { app: "gmail" }, signal })).toContain("[connect:7]");
        expect(asked).toEqual(["gmail", "gmail"]);
    });

    test("no connect tool when every app has an account", () => {
        const tools = connectorRouterTools({ entries: entries({ calls: [] }), connectable: [] });

        expect(tools.map((tool) => tool.name)).toEqual([
            "connectors_search_tools",
            "connectors_get_tool_schemas",
            "connectors_execute",
        ]);
    });
});
