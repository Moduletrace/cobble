import { useCallback, useEffect, useState } from "react";
import type { InfraProposalView } from "@/src/types";
import loadRefView, { primeRefView, subscribeRefView } from "../(utils)/ref-view-loader";

type Params = {
    proposal_id: number;
};

/**
 * A service or container a bot proposed (`[infra-proposal:ID]`), for its
 * card: read when the chip renders, so it shows whether it's still
 * waiting. Only the user it was proposed to can read it; anyone else gets
 * null. A read that failed or hung is tried again (`loadRefView`), so the
 * card isn't unopenable until the page is reloaded, and deciding on one
 * card tells the thread's other cards of the same proposal.
 */
export default function useInfraProposal({ proposal_id }: Params) {
    const [view, setViewState] = useState<InfraProposalView | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let live = true;
        const key = `infra-proposal:${proposal_id}`;

        setLoading(true);

        const unsubscribe = subscribeRefView({
            key,
            listener: (next) => {
                if (!live) return;
                setViewState(next as InfraProposalView);
                setLoading(false);
            },
        });

        loadRefView<InfraProposalView>({
            key,
            url: `/api/admin/infra-proposals/get-proposal?proposal_id=${proposal_id}`,
        }).then((result) => {
            if (!live) return;
            setViewState(result);
            setLoading(false);
        });

        return () => {
            live = false;
            unsubscribe();
        };
    }, [proposal_id]);

    const setView = useCallback(
        (next: InfraProposalView) => {
            primeRefView({ key: `infra-proposal:${proposal_id}`, view: next });
            setViewState(next);
        },
        [proposal_id],
    );

    return { view, loading, setView };
}