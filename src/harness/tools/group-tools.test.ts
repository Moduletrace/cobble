import { describe, expect, test } from "bun:test";
import replyLoadedToolNames from "@/src/bots-queue/reply-loaded-tool-names";
import type { HarnessTool } from "../types";
import groupTools from "./group-tools";
import { ToolGroups } from "./tool-groups";

const tool = (name: string): HarnessTool => ({ name, description: name, run: async () => "" });

describe("groupTools", () => {
    test("defers a family's tools, except the ones to keep loaded", () => {
        const [list, create, reply] = groupTools({
            tools: [tool("list_tasks"), tool("create_task"), tool("send_reply")],
            keep_loaded: ["list_tasks"],
        });

        expect(list).toMatchObject({ group: "tasks", deferred: false });
        expect(create).toMatchObject({ group: "tasks", deferred: true });
        expect(reply!.group).toBeUndefined();
    });

    test("every tool a reply keeps loaded is one of a family", () => {
        const grouped = Object.values(ToolGroups).flat();
        const kept = replyLoadedToolNames({
            has_open_plan: true,
            has_task_thread: true,
            has_coordinator_request: true,
            is_crew_request: true,
        });

        for (const name of kept) expect(grouped).toContain(name);
    });
});
