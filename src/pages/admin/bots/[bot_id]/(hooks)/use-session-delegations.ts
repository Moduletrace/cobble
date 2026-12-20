import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import { useCallback, useEffect, useRef, useState } from "react";
import useRefocus from "@/src/hooks/use-refocus";
import useServerEvent from "@/src/hooks/use-server-event";
import type { BotDelegation, BotUpdatedData } from "@/src/types";

type Params = {
    bot_id: number;
    session_id?: number | null;
};

/**
 * Pushes come in bursts: one read for the lot.
 */
const RefreshDelayMs = 500;

/**
 * The work this conversation handed to other bots that is still open, shown
 * at the end of the thread. Seeded by the history read (`reset`), read again
 * (`api/admin/bots/delegations`) when the bot or one of the bots holding the
 * work is pushed, when a message lands (the outcome is a crew message) and on
 * every return to the page.
 */
export default function useSessionDelegations({ bot_id, session_id }: Params) {
    const [delegations, setDelegations] = useState<BotDelegation[]>([]);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const open_session = useRef(session_id);
    const listed = useRef(delegations);

    open_session.current = session_id;
    listed.current = delegations;

    const load = useCallback(async () => {
        const asked = open_session.current;

        if (!asked) return;

        const res = await fetchApi<Record<string, unknown>, APIResponseObject<BotDelegation>>(
            `/api/admin/bots/delegations`,
            { method: "POST", body: { session_id: asked } },
        ).catch(() => null);

        if (open_session.current != asked) return;
        if (!res?.success || !Array.isArray(res.payload)) return;

        setDelegations(res.payload);
    }, []);

    const refresh = useCallback(() => {
        if (timer.current) clearTimeout(timer.current);

        timer.current = setTimeout(() => {
            timer.current = null;
            void load();
        }, RefreshDelayMs);
    }, [load]);

    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
    }, []);

    useServerEvent({
        event: "server:bot-updated",
        onData: (data: BotUpdatedData) => {
            if (data.id == bot_id || listed.current.some((item) => item.target_bot_id == data.id)) refresh();
        },
    });

    useServerEvent({
        event: "server:bot-message",
        onData: (data: { bot_id?: number | string | null }) => {
            if (data?.bot_id == bot_id) refresh();
        },
    });

    useRefocus({ onRefocus: refresh });

    const reset = useCallback(({ delegations }: { delegations?: BotDelegation[] | null }) => {
        setDelegations(delegations || []);
    }, []);

    return { delegations, reset };
}
