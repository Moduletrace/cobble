import syncCustomContainers from "@/src/functions/backend/db/custom-containers/sync-custom-containers";

/**
 * Keeps every custom container as it should be (`syncCustomContainers`).
 */
export default async function cronSyncCustomContainers() {
    await syncCustomContainers();
}
