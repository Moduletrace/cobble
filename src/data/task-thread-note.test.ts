import { describe, expect, test } from "bun:test";
import { AppData } from "./app-data";
import { TaskThreadNote } from "./harness-prompts";

describe("TaskThreadNote", () => {
    test("names the task with its ref, status and brief", () => {
        const note = TaskThreadNote({
            task: { id: 12, title: "Recheck the invoices", status: "blocked", blocked_reason: "needs your login", description: "Compare March with April.", bot_id: 3 },
        });

        expect(note).toContain("[task:12] Recheck the invoices (blocked: needs your login)");
        expect(note).toContain("Compare March with April.");
        expect(note).not.toContain("workspace-wide");
    });

    test("says a task with no bot in a workspace is workspace-wide", () => {
        const note = TaskThreadNote({ task: { id: 4, title: "Launch", status: "doing", bot_id: null, workspace_id: 2 } });

        expect(note).toContain("workspace-wide");
    });

    test("cuts a long brief and points at list_tasks for the rest", () => {
        const description = "x".repeat(AppData.TaskThreadBriefMaxChars + 50);
        const note = TaskThreadNote({ task: { id: 1, title: "Long", status: "todo", description, bot_id: 1 } });

        expect(note).toContain("read the rest with list_tasks");
        expect(note).not.toContain(description);
    });
});
