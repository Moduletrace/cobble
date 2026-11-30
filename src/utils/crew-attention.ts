import type { BotWithFace } from "@/src/types";
import conversationHref from "./conversation-href";

type Params<T extends BotWithFace> = {
    bots: T[];
};

export type CrewAttentionEntry<T extends BotWithFace> = {
    bot: T;
    /**
     * The chat the face came from: the workspace's conversation, or the
     * bot's own chat (null).
     */
    workspace_id: number | null;
    href: string;
};

/**
 * The workers behind the coordinator's crew counts (`crewCounts`), split
 * into the ones that need the user and the ones working, each linked to
 * the chat whose job set its face (`face_workspace_id`, else its own chat).
 * The coordinator is never listed, and every other face is left out.
 */
export default function crewAttention<T extends BotWithFace>({ bots }: Params<T>) {
    const entry = (bot: T): CrewAttentionEntry<T> => {
        const workspace_id = Number(bot.face_workspace_id) || null;

        return {
            bot,
            workspace_id,
            href: conversationHref({ bot_id: Number(bot.id), workspace_id }),
        };
    };
    const workers = bots.filter((bot) => bot.kind != "coordinator");

    return {
        needs_you: workers.filter((bot) => bot.face == "needs-you").map(entry),
        working: workers.filter((bot) => bot.face == "working").map(entry),
    };
}
