import { useCallback, useEffect, useState } from "react";
import type { CoordinatorRequestView } from "@/src/types";
import loadRefView, { primeRefView, subscribeRefView } from "../(utils)/ref-view-loader";

type Params = {
    request_id: number;
};

/**
 * A worker's request to the coordinator (`[coordinator-request:ID]`), for
 * its card: read when the card renders, retried when a read fails or hangs
 * (`loadRefView`), and shared with every other card of the same request
 * once one is decided. Only the user it was made for and the super admin
 * read it; anyone else gets null.
 */
export default function useCoordinatorRequest({ request_id }: Params) {
    const [view, setViewState] = useState<CoordinatorRequestView | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let live = true;
        const key = `coordinator-request:${request_id}`;

        setLoading(true);

        const unsubscribe = subscribeRefView({
            key,
            listener: (next) => {
                if (!live) return;
                setViewState(next as CoordinatorRequestView);
                setLoading(false);
            },
        });

        loadRefView<CoordinatorRequestView>({
            key,
            url: `/api/admin/coordinator-requests/get-request?request_id=${request_id}`,
        }).then((result) => {
            if (!live) return;
            setViewState(result);
            setLoading(false);
        });

        return () => {
            live = false;
            unsubscribe();
        };
    }, [request_id]);

    const setView = useCallback(
        (next: CoordinatorRequestView) => {
            primeRefView({ key: `coordinator-request:${request_id}`, view: next });
            setViewState(next);
        },
        [request_id],
    );

    return { view, loading, setView };
}
