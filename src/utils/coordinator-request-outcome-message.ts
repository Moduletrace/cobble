import type { CoordinatorRequestStatus } from "@/src/dict/coordinator-request-dict";

type Params = {
    request_id: number;
    status: CoordinatorRequestStatus;
    title: string;
    /**
     * The coordinator's note, the rejection, or why it failed.
     */
    answer?: string | null;
};

/**
 * How a worker's request to the coordinator ended, as it lands in the
 * worker's conversation (shown as from the coordinator, read by the model
 * as data): what happened, the note, and what to do next.
 */
export default function coordinatorRequestOutcomeMessage({ request_id, status, title, answer }: Params) {
    const note = answer?.trim() || "";
    const what = `request #${request_id}: ${title.trim()}`;
    const head =
        status == "done"
            ? `I did what you asked (${what}).`
            : status == "refused"
              ? `I didn't do what you asked (${what}).`
              : status == "rejected"
                ? `The super admin rejected your ${what}. Nothing was done.`
                : `Your ${what} didn't get an answer.`;
    const next =
        status == "done"
            ? `Check it took, then carry on with the work that needed it.`
            : status == "refused" || status == "rejected"
              ? `Don't ask for the same again. Find another way, or tell the user what you'd need and why.`
              : `Tell the user, and ask again later if it's still needed.`;

    return [head, note, next].filter(Boolean).join("\n\n");
}
