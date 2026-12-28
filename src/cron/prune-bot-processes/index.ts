import pruneBotProcesses from "@/src/functions/backend/db/bot-processes/prune-bot-processes";

/**
 * Deletes background processes that ended long ago; running ones stay.
 */
export default async function pruneBotProcessesJob() {
    return await pruneBotProcesses();
}
