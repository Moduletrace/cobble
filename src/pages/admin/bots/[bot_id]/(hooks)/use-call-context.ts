import { useEffect, useState } from "react";
import type { MessageCallContext } from "@/src/types";
import fetchCallContext from "../(functions)/fetch-call-context";

type Params = {
    message_id: number;
    call_id: number;
    /**
     * Read only once the Context tab is opened.
     */
    enabled: boolean;
};

/**
 * What a model call was sent, read the first time it is asked for and kept
 * while the call's modal is open.
 */
export default function useCallContext({ message_id, call_id, enabled }: Params) {
    const [context, set_context] = useState<MessageCallContext>();
    const [error, set_error] = useState<string>();
    const wanted = enabled && !context;

    useEffect(() => {
        if (!wanted) return;

        let dropped = false;

        set_error(undefined);

        fetchCallContext({ message_id, call_id })
            .catch(() => null)
            .then((res) => {
                if (dropped) return;

                if (res?.success && res.singleRes) set_context(res.singleRes);
                else set_error(res?.msg || `Couldn't load this call's context.`);
            });

        return () => {
            dropped = true;
        };
    }, [wanted, message_id, call_id]);

    return { context, error };
}
