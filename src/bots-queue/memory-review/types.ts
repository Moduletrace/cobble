import type { BUN_SQLITE_COBBLE_BOT_MESSAGES } from "@/db/types/db";

export type MemoryReviewMessage = Pick<
    BUN_SQLITE_COBBLE_BOT_MESSAGES,
    | "id"
    | "created_at"
    | "author"
    | "text"
    | "plan_mode"
    | "from_ask_id"
    | "from_install_request_id"
    | "from_coordinator_request_id"
    | "from_process_id"
    | "carried_from_session_id"
>;

/**
 * The memories a review reads, every layer of them, so it neither repeats a
 * line one already has nor moves it to another. `workspace` is null outside
 * a workspace, where there is none to write to.
 */
export type ReviewedMemories = {
    core: string;
    user: string;
    workspace: string | null;
    /**
     * Whether the user manages the crew: core memory is in every user's
     * runs, so a member's conversation never changes it.
     */
    can_write_core: boolean;
};
