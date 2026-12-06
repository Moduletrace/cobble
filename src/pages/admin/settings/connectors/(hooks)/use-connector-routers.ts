import { useCallback, useEffect, useState } from "react";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { ConnectorRoutersPayload } from "@/src/types";

type Params = {
    connection_id: number;
};

/**
 * One connection's routers, read when the Routers tab opens and again after
 * each change.
 */
export default function useConnectorRouters({ connection_id }: Params) {
    const [payload, setPayload] = useState<ConnectorRoutersPayload>();
    const [error, setError] = useState<string>();

    const refresh = useCallback(async () => {
        if (!connection_id) return;

        setError(undefined);

        const res = await fetchApi<Record<string, unknown>, APIResponseObject<ConnectorRoutersPayload>>(
            `/api/admin/connectors/routers?connection_id=${connection_id}`,
            { method: "GET" },
        ).catch(() => null);

        if (!res?.success || !res.singleRes) {
            setError(res?.msg || "Couldn't read this connection's routers.");
            return;
        }

        setPayload(res.singleRes);
    }, [connection_id]);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    return { payload, error, refresh };
}
