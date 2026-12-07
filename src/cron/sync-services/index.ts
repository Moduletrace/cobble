import syncServices from "@/src/functions/backend/db/services/sync-services";

/**
 * Checks every service on every computer (`syncServices`): starts what
 * should run, restarts what died or keeps failing its health check, stops
 * what was turned off.
 */
export default async function cronSyncServices() {
    const sync = await syncServices();

    if (!sync.ok) throw new Error(sync.error || "Checking services failed.");
}
