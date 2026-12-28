import { z } from "zod";
import { MemoryReviewData } from "@/src/data/memory-review-data";

const Text = z.string().trim().min(1).max(MemoryReviewData.EditMaxChars);

/**
 * The layers a review writes to, each the bot's own: what it knows about
 * this user, its notes for one workspace (`workspace_bots.memory`, never
 * another bot's), and its core memory, which its
 * every run reads, for every user and in every workspace.
 */
export const MemoryScopes = ["user", "workspace", "core"] as const;

export type MemoryScope = (typeof MemoryScopes)[number];

/**
 * One change a memory review proposes. `quote` is the user's own words
 * behind it, checked against what they wrote (`memoryEditProblem`).
 */
export const MemoryEditSchema = z.discriminatedUnion("action", [
    z.object({
        action: z.literal("add"),
        scope: z.enum(MemoryScopes),
        text: Text,
        quote: z.string().trim().min(1),
    }),
    z.object({
        action: z.literal("replace"),
        scope: z.enum(MemoryScopes),
        old: z.string().trim().min(1),
        text: Text,
        quote: z.string().trim().min(1),
    }),
]);

export const MemoryReviewSchema = z.object({
    edits: z.array(MemoryEditSchema).max(MemoryReviewData.MaxEdits),
});

export type MemoryEdit = z.infer<typeof MemoryEditSchema>;
