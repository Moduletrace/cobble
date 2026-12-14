import { z } from "zod";
import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import createCoordinatorRequest from "@/src/functions/backend/db/coordinator-requests/create-coordinator-request";
import coordinatorRequestRef from "@/src/utils/coordinator-request-ref";
import type { HarnessTool } from "../../types";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    /**
     * The conversation the card goes in and the outcome comes back to.
     */
    session_id: number | string;
    workspace_id?: number | string | null;
    /**
     * The worker's computers where it runs: the ones a request may name.
     */
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
    /**
     * Called with the card's ref, which the app puts under the message.
     */
    onPropose: (params: { ref: string }) => void;
};

type Args = {
    title: string;
    request: string;
    reason: string;
    computer_id?: number;
};

/**
 * A worker's way to get done what only the coordinator can do: a global
 * install on a computer, a crew or access change, a setting outside its
 * reach. It puts a card up that the super admin approves or rejects
 * (`createCoordinatorRequest`); nothing reaches the coordinator before
 * that. Approved, the coordinator does it and answers, and the worker is
 * woken with how it ended.
 */
export default function requestCoordinatorTool({ user_id, bot_id, session_id, workspace_id, computers, onPropose }: Params): HarnessTool<Args> {
    const listed = computers.map((computer) => `${computer.id} (${computer.name || computer.kind})`).join(", ");

    return {
        name: "request_coordinator",
        description: `Ask the coordinator to do something only it can do, for the work the user gave you: install something system-wide on a computer (you have no sudo there), give you or another bot access to a computer or a workspace, change a bot's role, permissions or crew, or anything else outside your own reach. Not for work you can do yourself (install pip/npm packages into your own ~/.local first) or that another bot can do (ask_bot). The user (the super admin) approves or rejects it on a card under your message; nothing happens before that, and nothing beyond what you write: write the request exactly (what to do, on which computer, bot or workspace by name and id, the package names), since the coordinator does only what was approved. ${
            listed ? `Your computers here: ${listed}; name the one it is about with computer_id.` : ""
        } After asking, end your reply with send_reply status "blocked", saying in a sentence what you asked for and that it waits on the super admin's approval; don't promise results. You're woken in this conversation with how it ended. Never ask for the same thing twice while one is open.`,
        schema: z.object({
            title: z.string().trim().min(3).max(AppData.CoordinatorRequestTitleMaxChars).describe("What you ask for, in a line, e.g. \"Install ffmpeg on main\""),
            request: z
                .string()
                .trim()
                .min(10, "Say exactly what the coordinator should do")
                .max(AppData.CoordinatorRequestMaxChars)
                .describe("Exactly what the coordinator should do, with names and ids: the super admin approves this text word for word"),
            reason: z.string().trim().min(10, "Say why the work needs it").max(AppData.CoordinatorRequestReasonMaxChars).describe("Why the work needs it and what the user asked for"),
            computer_id: z.number().int().positive().optional().describe("The computer it is about, if any"),
        }),
        run: async ({ args }) => {
            const { request_id } = await createCoordinatorRequest({
                user_id,
                bot_id,
                session_id,
                workspace_id,
                computer_id: args.computer_id,
                title: args.title,
                request: args.request,
                reason: args.reason,
            });

            onPropose({ ref: coordinatorRequestRef({ id: request_id }) });

            return `Request #${request_id} ("${args.title}") is on a card under your message, waiting for the user (the super admin) to approve it. Nothing happens until then. Don't write its ref yourself and don't try it another way meanwhile. End your reply with send_reply status "blocked", saying what you asked for and that it waits on approval; you're woken here with how it ended.`;
        },
    };
}
