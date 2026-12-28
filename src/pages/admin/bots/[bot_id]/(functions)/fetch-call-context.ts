import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { MessageCallContext } from "@/src/types";

type Params = {
    message_id: number;
    call_id: number;
};

/**
 * What one of a message's model calls was sent, for the Context tab of its
 * modal.
 */
export default async function fetchCallContext({ message_id, call_id }: Params) {
    return await fetchApi<Params, APIResponseObject<MessageCallContext>>("/api/admin/bots/message-call-context", {
        method: "POST",
        body: { message_id, call_id },
    });
}
