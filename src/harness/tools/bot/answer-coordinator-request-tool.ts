import { z } from "zod";
import type { BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import answerCoordinatorRequest from "@/src/functions/backend/db/coordinator-requests/answer-coordinator-request";
import type { HarnessTool } from "../../types";

type Params = {
    /**
     * The super admin's session with the coordinator the requests were
     * approved into.
     */
    session_id: number | string;
    /**
     * The approved requests still owed an answer there.
     */
    requests: BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS[];
};

type Args = {
    request_id: number;
    outcome: "done" | "refused";
    note: string;
};

/**
 * The coordinator's answer to a request the super admin approved. The
 * worker that asked hears it at once and is woken with it.
 */
export default function answerCoordinatorRequestTool({ session_id, requests }: Params): HarnessTool<Args> {
    const listed = requests.map((request) => `#${request.id} (${request.title})`).join(", ");

    return {
        name: "answer_coordinator_request",
        description: `Answer a worker's request the super admin approved (open here: ${listed}), once, after you've acted: "done" once you did what it asks and checked it took, or "refused" with why (it asks for more than was approved, or something you must not do). The note goes to the bot that asked: what you did (names, ids, versions, where), or why not and what it could do instead. If the request needs work on a computer, queue it first (send_reply with work, naming the request), and answer from that run once it's done.`,
        schema: z.object({
            request_id: z.number().int().positive(),
            outcome: z.enum(["done", "refused"]),
            note: z.string().trim().min(1).max(AppData.CoordinatorRequestAnswerMaxChars),
        }),
        run: async ({ args }) => {
            const answered = await answerCoordinatorRequest({
                request_id: args.request_id,
                coordinator_session_id: session_id,
                outcome: args.outcome,
                note: args.note,
            });

            if (!answered) return `Request #${args.request_id} isn't open in this conversation (already answered, or never approved here). Nothing was sent.`;

            return `Answered request #${args.request_id} (${args.outcome}). The bot that asked has been told and woken. Finish with a short report for the super admin here.`;
        },
    };
}
