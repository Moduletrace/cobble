import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { CustomContainerView } from "@/src/types";

/**
 * Every custom container with its env (super admin).
 */
export default async function fetchContainers() {
    return await fetchApi<Record<string, never>, APIResponseObject<CustomContainerView>>(`/api/admin/containers/grab-containers`, {
        method: "GET",
    });
}
