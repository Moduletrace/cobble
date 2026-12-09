import { useContext, useEffect, useState } from "react";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import { AppContext } from "@/src/pages/__root";
import { useBotFilePlace } from "./use-bot-file";
import type { BotFileScopesPayload, PublicBotFile } from "@/src/types";

/**
 * The saved file behind a chat attachment, fetched once per media id: a
 * `[media:]` pill names the media, and the files API answers it the same
 * way it answers a `[file:]` chip (scoped, access-checked). Failures are
 * remembered too, so a deleted copy doesn't refetch on every render.
 */
const fetched = new Map<number, Promise<PublicBotFile | null>>();

export default function useBotMediaFile({ media_id }: { media_id: number }): PublicBotFile | null {
    const { pageProps } = useContext(AppContext);
    const known = pageProps?.bot_files?.files?.find((it) => it.media_id == media_id);
    const [fetched_file, setFetchedFile] = useState<PublicBotFile | null>(null);
    const { bot_id, workspace_id } = useBotFilePlace();

    useEffect(() => {
        if (known || !bot_id || !media_id) return;

        let live = true;
        const cached = fetched.get(media_id);

        const pending =
            cached ||
            fetchApi<{}, APIResponseObject<BotFileScopesPayload>>(
                `/api/admin/bots/files?media_id=${media_id}&bot_id=${bot_id}${workspace_id ? `&workspace_id=${workspace_id}` : ""}`,
                { method: "GET" },
            )
                .then((res) => (res?.success && res.singleRes?.files?.length ? res.singleRes.files[0] : null))
                .catch(() => null)
                .then((file) => file || null);

        if (!cached) fetched.set(media_id, pending);

        pending.then((file) => {
            if (live) setFetchedFile(file);
        });

        return () => {
            live = false;
        };
    }, [media_id, bot_id, workspace_id, known]);

    return known || fetched_file;
}
