import { describe, expect, test } from "bun:test";
import type { BotWithFace } from "@/src/types";
import crewAttention from "./crew-attention";
import { crewCounts } from "./crew-status";

const crew: BotWithFace[] = [
    { id: 1, kind: "coordinator", face: "needs-you" },
    { id: 2, kind: "worker", face: "needs-you", face_workspace_id: 5 },
    { id: 3, kind: "worker", face: "needs-you", face_workspace_id: null },
    { id: 4, kind: "worker", face: "working", face_workspace_id: 7 },
    { id: 5, kind: "worker", face: "asleep", face_workspace_id: 7 },
    { id: 6, kind: "worker", face: "idle" },
];

describe("crewAttention", () => {
    test("lists the workers behind the counts, never the coordinator", () => {
        const { needs_you, working } = crewAttention({ bots: crew });
        const counts = crewCounts({ bots: crew });

        expect(needs_you.map((entry) => entry.bot.id)).toEqual([2, 3]);
        expect(working.map((entry) => entry.bot.id)).toEqual([4]);
        expect(needs_you.length).toBe(counts.needs_you);
        expect(working.length).toBe(counts.working);
    });

    test("links the workspace chat the face came from", () => {
        const { needs_you, working } = crewAttention({ bots: crew });

        expect(needs_you[0]?.href).toBe("/admin/workspaces/5/bots/2");
        expect(working[0]?.href).toBe("/admin/workspaces/7/bots/4");
    });

    test("links the bot's own chat when no workspace set the face", () => {
        const { needs_you } = crewAttention({ bots: crew });

        expect(needs_you[1]?.workspace_id).toBeNull();
        expect(needs_you[1]?.href).toBe("/admin/bots/3");
    });
});
