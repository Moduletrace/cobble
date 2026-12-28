import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { BotMemoryUpdateView } from "@/src/types";

/**
 * What a memory review saved (`memory-updates/get-memory-update`), for its
 * modal.
 */
export default async function fetchMemoryUpdate({ memory_update_id }: { memory_update_id: number }) {
    return await fetchApi<{}, APIResponseObject<BotMemoryUpdateView>>(
        `/api/admin/memory-updates/get-memory-update?memory_update_id=${encodeURIComponent(String(memory_update_id))}`,
        { method: "GET" },
    );
}
