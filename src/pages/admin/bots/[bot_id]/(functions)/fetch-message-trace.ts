import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { BotTraceJob } from "@/src/types";

type Params = {
    message_id: number;
};

/**
 * What the run behind one message did, in detail, for its Details modal:
 * each call's turn and Copy debug logs. A request of its own beside the
 * details, since a long run's tool answers are the biggest thing the modal
 * reads.
 */
export default async function fetchMessageTrace({ message_id }: Params) {
    return await fetchApi<{ message_id: number }, APIResponseObject<BotTraceJob[]>>(
        "/api/admin/bots/message-trace",
        { method: "POST", body: { message_id } },
    );
}