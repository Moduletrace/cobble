import { useCallback, useEffect, useState } from "react";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";

type Params = {
    /**
     * The read route under `/api/admin/` and the query naming the row.
     */
    path: string;
    query: string;
    id: number;
};

/**
 * Reads the row a session is the thread of (its routine, hook or task) when
 * the session shows, and keeps what a quick action saved. Null while it
 * loads, and when it was deleted or isn't the user's.
 */
export default function useSessionAnchor<T extends { [k: string]: any }>({ path, query, id }: Params) {
    const [row, setRow] = useState<T | null>(null);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<string>();

    useEffect(() => {
        let live = true;

        setRow(null);
        setProblem(undefined);

        fetchApi<{}, APIResponseObject<T>>(`/api/admin/${path}?${query}=${id}`, { method: "GET" })
            .catch(() => null)
            .then((res) => {
                if (live && res?.success && res.singleRes) setRow(res.singleRes);
            });

        return () => {
            live = false;
        };
    }, [path, query, id]);

    /**
     * Runs a save, keeping the row it answers with.
     */
    const act = useCallback(
        async ({ save }: { save: () => Promise<APIResponseObject<T>> }) => {
            if (busy) return;

            setBusy(true);
            setProblem(undefined);

            const res = await save().catch(() => null);

            setBusy(false);

            if (!res?.success) {
                setProblem(res?.msg || "That didn't work.");
                return;
            }

            if (res.singleRes) setRow(res.singleRes);
        },
        [busy],
    );

    return { row, setRow, busy, problem, act };
}
