import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { ServiceView } from "@/src/types";

/**
 * Every service, or one computer's.
 */
export default async function fetchServices({ computer_id }: { computer_id?: number } = {}) {
    return await fetchApi<Record<string, never>, APIResponseObject<ServiceView>>(
        `/api/admin/services/grab-services${computer_id ? `?computer_id=${computer_id}` : ""}`,
        { method: "GET" },
    );
}
