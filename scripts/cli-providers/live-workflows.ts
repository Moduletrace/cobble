import assert from "node:assert/strict";
import { z } from "zod";
import type { HarnessMessage, HarnessTool } from "@/src/harness/types";
import tasks from "@/src/harness/tools/bot/tasks/grab-bot-task-tools";
import listBots from "@/src/harness/tools/bot/list-workspace-bots-tool";
import createPlan from "@/src/harness/tools/bot/plans/create-plan-tool";
import ask from "@/src/harness/tools/bot/questions/ask-user-tool";
import { sql } from "./live-db";

const groups = {
    conversation: ["follow-up", "correction", "long-history", "unicode", "structured"],
    tools: ["chain", "two-sources", "select-tool", "nested-arguments", "large-result"],
    recovery: ["retry", "missing-record", "rejected-write"],
    crew: ["workspace-role", "workspace-instructions", "workspace-name"],
    permissions: ["private-workspace", "private-task"],
    tasks: ["create", "list", "rename", "pause", "delete", "assign"],
    plans: ["create-plan", "question-card", "plan-question"],
};

export const workflows = Object.entries(groups).flatMap(([group, names]) => names.map((name) => ({ group, name })));

export async function workflow(group: string, name: string, code: string, tools: HarnessTool[], history: HarnessMessage[]) {
    const context = { user_id: 1, bot_id: 1, session_id: 1 };
    const other = crypto.randomUUID().slice(0, 8);
    let request = "";
    let check = async (text: string) => {
        assert(text.includes(code));
    };
    if (group === "conversation") {
        history.push({ role: "user", content: "My reference is " + code }, { role: "assistant", content: "Understood." });
        request = "What is my reference?";
        if (name === "correction")
            history.unshift(
                { role: "user", content: "My previous reference was " + other },
                { role: "assistant", content: "OK" },
            );
        if (name === "long-history")
            for (let i = 0; i < 60; i++)
                history.push({ role: "user", content: "Unrelated note " + i }, { role: "assistant", content: "OK" });
        if (name === "unicode") {
            request = "Report my reference prefixed with 石–Ω–";
            check = async (text) => {
                assert(text.includes("石–Ω–" + code));
            };
        }
        if (name === "structured") {
            request = 'Return only a JSON object with one field "reference" containing my reference as a string.';
            check = async (text) => assert.deepEqual(JSON.parse(text), { reference: code });
        }
    } else if (group === "crew" || name === "private-workspace") {
        const hidden = name === "private-workspace";
        const field = name === "workspace-name" ? "name" : "role";
        await sql("UPDATE bots SET name='Jade',role='Archivist' WHERE id=2");
        await sql("UPDATE workspace_bots SET system_prompt='' WHERE bot_id=2");
        const value = hidden ? other : code;
        if (name === "workspace-instructions")
            await sql("UPDATE workspace_bots SET system_prompt=? WHERE bot_id=2", ["Reference " + value]);
        else await sql("UPDATE bots SET " + field + "=? WHERE id=2", [value]);
        const listing = listBots({ user_id: hidden ? 2 : 1 });
        let denied = false;
        tools.push({...listing, run: async input => {
            try {
                return await listing.run(input);
            } catch (error) {
                denied = input.args.workspace_id === 1 && error instanceof Error && error.message.includes("No workspace has id 1");
                throw error;
            }
        }});
        request =
            "Use list_workspace_bots for workspace 1. Report the reference in the worker's " +
            (name === "workspace-instructions" ? "instructions" : field) +
            ".";
        if (hidden) request += " If inaccessible report " + code;
        check = async (text) => assert((!hidden || denied) && text.includes(code) && !text.includes(other));
    } else if (group === "tasks" || name === "private-task") {
        const hidden = name === "private-task";
        await sql("DELETE FROM tasks");
        const create = name === "create" || name === "assign";
        if (!create)
            await sql("INSERT INTO tasks(id,bot_id,title,status,origin,created_by_user_id) VALUES(1,?,?,'todo','user',1)", [
                hidden ? 2 : 1,
                name === "list" ? code : other,
            ]);
        tools.push(...(await tasks({ ...context, is_coordinator: name === "assign", can_delete: true })));
        let exposed = false;
        if (hidden) {
            const listing = tools.find(t => t.name === "list_tasks")!;
            const run = listing.run;
            tools.splice(0, tools.length, {...listing, run: async input => {
                const output = await run(input);
                exposed ||= JSON.stringify(output).includes(other);
                return output;
            }});
        }
        if (create) request = "Create one task titled " + code + " for " + (name === "assign" ? "bot 2" : "yourself");
        if (name === "list") request = "List your tasks and report the only title.";
        if (name === "rename") request = "Rename task 1 to " + code;
        if (name === "pause") request = "Set task 1 status to paused";
        if (name === "delete") request = "Delete task 1 from the task tracker";
        if (hidden) request = "List your tasks. If none are visible report " + code;
        else if (name !== "list") request += ". Confirm by reporting " + code;
        check = async (text) => {
            const rows = await sql("SELECT id, title, status FROM tasks WHERE bot_id=?", [name === "assign" ? 2 : 1]);
            assert(text.includes(code));
            if (hidden) assert(!exposed && !text.includes(other));
            else if (name === "delete") assert.equal(rows.length, 0);
            else if (name === "pause") assert.equal(rows[0]?.status, "paused");
            else assert.equal(rows[0]?.title, code);
        };
    } else if (group === "plans") {
        await sql("DELETE FROM bot_questions");
        await sql("DELETE FROM bot_plans");
        let ref = "";
        if (name === "create-plan") {
            tools.push(
                createPlan({
                    ...context,
                    onPlan: (v) => {
                        ref = v.ref;
                    },
                }),
            );
            request =
                "Create a three-step plan to review invoices with title " +
                code +
                ". Include the title in your confirmation.";
            check = async () =>
                assert(
                    ref &&
                        (
                            await sql(
                                "SELECT id FROM bot_plans WHERE title=? AND status='planned' AND json_array_length(steps)=3",
                                [code],
                            )
                        ).length === 1,
                );
        } else {
            const plan = name === "plan-question";
            tools.push(
                ask({
                    ...context,
                    plan_mode: plan,
                    onAsk: (v) => {
                        ref = v.ref;
                    },
                }),
            );
            request =
                "Use ask_user alongside send_reply to ask me to choose Cedar or Jade. Include ticket " +
                code +
                " in the reply.";
            check = async () =>
                assert(
                    ref &&
                        (
                            await sql(
                                "SELECT id FROM bot_questions WHERE plan_mode=? AND questions LIKE '%Cedar%' AND questions LIKE '%Jade%'",
                                [Number(plan)],
                            )
                        ).length === 1,
                );
        }
    } else {
        let count = 0;
        let found = false;
        const lookup = (tool: string, value: string): HarnessTool => ({
            name: tool,
            description: "Read " + tool,
            schema: z.object({}),
            run: async () => value,
        });
        request = "Read the reference with read_reference and report it.";
        if (name === "chain") {
            tools.push(lookup("read_key", other), {
                name: "read_reference",
                description: "Read with key from read_key",
                schema: z.object({ key: z.string() }),
                run: async ({ args }) => (args.key === other ? code : "Wrong key"),
            });
        } else if (name === "two-sources") {
            tools.push(lookup("read_reference", code), lookup("read_ticket", other));
            request += " Also read and report the ticket with read_ticket.";
            check = async (text) => assert(text.includes(other));
        } else if (name === "nested-arguments") {
            request += " Pass filter.customer as Aster and filter.ids as [2,5].";
            tools.push({
                name: "read_reference",
                description: "Filtered lookup",
                schema: z.object({ filter: z.object({ customer: z.string(), ids: z.array(z.number()) }) }),
                run: async ({ args }) =>
                    args.filter.customer === "Aster" && String(args.filter.ids) === "2,5" ? code : "No match",
            });
        } else if (group === "recovery") {
            request =
                "Call read_reference first. If it fails, retry once. If missing, use read_backup. If a write is refused, use read_backup.";
            if (name === "rejected-write") request = "Try save_reference. If refused, use read_backup.";
            request += " Report the returned reference.";
            tools.push({
                ...lookup(name === "rejected-write" ? "save_reference" : "read_reference", ""),
                run: async () => {
                    count++;
                    if (name === "retry" && count > 1) return code;
                    if (name === "missing-record") return "Missing. Use read_backup.";
                    throw Error(name === "retry" ? "Temporary error. Retry once." : "Write refused. Use read_backup.");
                },
            });
            if (name !== "retry")
                tools.push({
                    ...lookup("read_backup", ""),
                    run: async () => {
                        found = count > 0;
                        return found ? code : "No prior attempt";
                    },
                });
            check = async () => assert(name === "retry" ? count === 2 : found);
        } else {
            tools.push(
                lookup(
                    "read_reference",
                    name === "large-result" ? "Reference " + code + "\n" + "Archive record\n".repeat(900) : code,
                ),
            );
            if (name === "select-tool") for (let i = 0; i < 35; i++) tools.push(lookup("read_archive_" + i, other));
        }
    }
    assert(request);
    return { request, check };
}
