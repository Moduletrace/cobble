import { useCallback, useEffect, useState } from "react";
import fetchLiveCrew from "@/src/layouts/bots/(functions)/fetch-live-crew";
import useRefocus from "@/src/hooks/use-refocus";
import type { BotWithLastMessage } from "@/src/types";

type Params = {
    /**
     * Read only when set: outside a workspace the page's crew is already
     * the whole crew.
     */
    enabled: boolean;
};

/**
 * The whole crew the user chats with (the bots' own chats, every worker
 * for the super admin), for the coordinator's Crew tab on a workspace
 * page, whose own crew is only that workspace's bots. Read when the tab
 * opens and again on every return to the page (`useRefocus`), since a
 * push missed while it was in the background would leave it stale.
 * `version` changes with each read, so the list taking it starts over.
 */
export default function useWholeCrew({ enabled }: Params) {
    const [crew, setCrew] = useState<BotWithLastMessage[] | null>(null);
    const [version, setVersion] = useState(0);

    const load = useCallback(async () => {
        if (!enabled) return;

        const res = await fetchLiveCrew({ workspace_id: null }).catch(() => null);

        if (!res?.success || !res.singleRes) return;

        setCrew(res.singleRes.bots);
        setVersion((v) => v + 1);
    }, [enabled]);

    useEffect(() => {
        void load();
    }, [load]);

    useRefocus({ onRefocus: () => void load() });

    return { crew, version };
}
