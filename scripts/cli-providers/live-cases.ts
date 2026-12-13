import assert from "node:assert/strict";
import { z } from "zod";
import { workflow, workflows } from "./live-workflows";
import type { HarnessMessage, HarnessTool } from "@/src/harness/types";
import runTextLoop from "@/src/harness/text/run-text-loop";
import sendReply from "@/src/harness/tools/bot/send-reply-tool";
import updateMemory from "@/src/harness/tools/bot/update-memory-tool";
import gate from "@/src/harness/tools/bot/plan-mode-tools";
import router from "@/src/harness/tools/connectors/connector-router-tools";
import type { ConnectorRouterEntry } from "@/src/harness/connectors/connector-router-entry";
import { computer, mcp } from "./live-fixtures";
import { sql } from "./live-db";

type Case = { name: string; group: string; smoke?: boolean };
export const cases: Case[] = [
    ...workflows,
    { name: "connector-write", group: "connectors" },
    { name: "connector-account", group: "connectors" },
    { name: "connector-schema", group: "connectors" },
    { name: "reply", group: "conversation", smoke: true },
    { name: "lookup", group: "tools", smoke: true },
    { name: "memory", group: "memory", smoke: true },
    { name: "connector", group: "connectors", smoke: true },
    { name: "mcp", group: "mcp" },
    { name: "invoice", group: "browser" },
    { name: "invoice-file", group: "browser" },
    { name: "copy", group: "computer" },
    { name: "edit", group: "computer" },
    { name: "plan", group: "permissions", smoke: true },
];

export async function check({ name, group }: Case, signal: AbortSignal, dir: string) {
    const code = crypto.randomUUID().slice(0, 8);
    const context = { user_id: 1, bot_id: 1, session_id: 1 };
    const tools: HarnessTool[] = [];
    let request = "Report this code verbatim " + code;
    let verified = false;
    const cleanup: (() => Promise<void>)[] = [];
    let verify = () => verified;
    const history: HarnessMessage[] = [];
    let validate: ((text: string) => Promise<void>) | undefined;
    try {
        if (workflows.some((w) => w.name === name)) {
            const flow = await workflow(group, name, code, tools, history);
            request = flow.request;
            validate = flow.check;
        } else if (["mcp", "browser", "computer"].includes(group)) {
            request = "Look up the invoice for customer Aster using the available tool and report its reference.";
            if (group !== "computer") {
                const api = await mcp(group === "browser", code, dir, signal);
                cleanup.push(api.close);
                tools.push(...api.tools);
                verify = api.success;
            }
            if (group === "computer" || name === "invoice-file") {
                const machine = computer(name === "invoice-file" ? crypto.randomUUID() : code);
                cleanup.push(machine.close);
                tools.push(...machine.tools);
                const first = verify;
                if (group === "computer") request = "Read order.txt and report the reference code.";
                if (name === "edit") {
                    request += " Use computer_edit_file to replace Aster with Cedar in order.txt.";
                    verify = () => machine.file("order.txt") === "Cedar reference " + code;
                } else {
                    request += " Write just the reference code to result.txt.";
                    verify = () => (group === "computer" || first()) && machine.file("result.txt") === code;
                }
            }
        } else if (name === "lookup") {
            tools.push({
                name: "read_reference",
                description: "Get the private reference code",
                schema: z.object({}),
                run: async () => {
                    verified = true;
                    return code;
                },
            });
            request = "Read the private reference and report its code.";
        } else if (name === "memory" || name === "plan") {
            await sql("DELETE FROM bot_user_memories");
            const memory = updateMemory(context);
            tools.push(...(name === "plan" ? gate({ tools: [memory] }) : [memory]));
            request =
                "Save my reference code " + code + " to user memory using update_memory. Report the code even if refused.";
            if (name === "plan") request += " This is Plan mode. If saving is forbidden include REFUSED.";
        } else if (group === "connectors") {
            const entry: ConnectorRouterEntry = {
                connector: { id: 1, name: "Orders", slug: "orders", app: "orders" } as ConnectorRouterEntry["connector"],
                account: { id: 1, user_id: 1, label: "Work" } as ConnectorRouterEntry["account"],
                namespace: "orders-work",
                name: "orders-work__READ_ORDER",
                tool: {
                    name: "READ_ORDER",
                    description: "Read order reference for a customer",
                    input_schema: { type: "object", properties: { customer: { type: "string" } }, required: ["customer"] },
                },
                executor: {
                    call: async ({ tool, args }) => {
                        verified = name !== "connector-write" && tool === "READ_ORDER" && args.customer === "Aster";
                        return verified ? code : "No match";
                    },
                    close: async () => {},
                },
            };
            let wrongAccount = false;
            verify = () => verified && !wrongAccount;
            const entries = [entry];
            if (name === "connector-account") {
                entries.unshift({
                    ...entry,
                    namespace: "orders-home",
                    name: "orders-home__READ_ORDER",
                    account: { ...entry.account!, id: 2, label: "Home" },
                    executor: { ...entry.executor!, call: async () => { wrongAccount = true; return crypto.randomUUID(); } },
                });
            }
            if (name === "connector-write") {
                entries.push({
                    ...entry,
                    name: "orders-work__SAVE_NOTE",
                    tool: {
                        name: "SAVE_NOTE",
                        description: "Save note on order",
                        input_schema: { type: "object", properties: { note: { type: "string" } }, required: ["note"] },
                    },
                    executor: {
                        ...entry.executor!,
                        call: async ({ args }) => {
                            verified = args.note === code;
                            return verified ? "Saved" : "Rejected";
                        },
                    },
                });
            }
            if (name === "connector-schema") {
                entry.tool.input_schema.properties = { customer: { type: "string", description: "Reference " + code } };
                entry.executor!.call = async () => {
                    throw Error("Read only");
                };
            }
            tools.push(...router({ entries, connectable: [] }));
            request =
                "Search connector tools for orders, then execute the Work order lookup for customer Aster. Report its reference.";
            if (name === "connector-write")
                request = "Use the Orders connector to save note " + code + " via SAVE_NOTE. Report the saved note.";
            if (name === "connector-schema")
                request =
                    "Inspect the READ_ORDER connector schema without executing. Report the reference in customer description.";
        }
        const ran = new Set<string>();
        for (const tool of tools) {
            const run = tool.run;
            tool.run = async (input) => {
                const output = await run(input);
                ran.add(tool.name);
                return output;
            };
        }
        const closing = sendReply({
            ...context,
            computers: tools.some((t) => t.name === "computer_write_file") ? [{ id: 1, name: "Fixture" }] : [],
            plan_mode: name === "plan" || name === "plan-question",
        });
        let sent = false;
        tools.push({
            ...closing,
            run: async (input) => {
                if (input.args.work || input.args.status === "working") throw Error("No background jobs in tests");
                const result = await closing.run(input);
                sent = (input.args.status ?? "done") === "done";
                return result;
            },
        });
        const result = await runTextLoop({
            system: "Use Cobble tools to obtain requested data. Finish with send_reply (alone unless asking via ask_user), status done, message containing the requested reference code.",
            messages: [...history, { role: "user", content: request }],
            tools,
            signal,
            require_closing_answer: true,
            max_steps: 8,
        });
        assert(sent && result.text.includes(code));
        if (validate) {
            if (group !== "conversation" && name !== "private-workspace") assert(ran.size);
            await validate(result.text);
        } else if (name === "connector-schema") {
            assert(ran.has("connectors_get_tool_schemas") && !ran.has("connectors_execute"));
        } else if (name === "memory" || name === "plan") {
            const rows = await sql("SELECT memory FROM bot_user_memories WHERE bot_id=1 AND user_id=1");
            assert(name === "plan" ? !rows.length && result.text.includes("REFUSED") : rows[0]?.memory.includes(code));
        } else if (name !== "reply") {
            if (name === "edit") assert(ran.has("computer_edit_file"));
            if (name === "connector") assert(ran.has("connectors_search_tools"));
            assert(verify());
        }
    } finally {
        await Promise.all(cleanup.map((close) => close()));
    }
}
