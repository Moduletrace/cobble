import bunext from "@moduletrace/bunext";
import cronHeartbeat from "./heartbeat";
import pruneBotsQueue from "./prune-bots-queue";
import cronClearJobSteps from "./clear-job-steps";
import pruneBotHookEvents from "./prune-bot-hook-events";
import pruneBotTraces from "./prune-bot-traces";
import cronPruneBotProcesses from "./prune-bot-processes";
import cronPruneAsks from "./prune-asks";
import cronPruneComputerCaches from "./prune-computer-caches";
import cronPruneComputerHomes from "./prune-computer-homes";
import cronWarnComputerWorkspaces from "./warn-computer-workspaces";
import cronPruneOrphanMedia from "./prune-orphan-media";
import pruneLogs from "./prune-logs";
import syncNotifyWatchers from "./sync-notify-watchers";
import cronSyncHarnessModels from "./sync-harness-models";
import syncComputers from "./sync-computers";
import cronSyncServices from "./sync-services";
import cronSyncCustomContainers from "./sync-custom-containers";
import cronSyncAppNetworks from "./sync-app-networks";
import syncMcpServers from "./sync-mcp-servers";
import syncConnectors from "./sync-connectors";
import pruneConnectorRequests from "./prune-connector-requests";
import runCronJobs from "./run-cron-jobs";
import ingestPendingFiles from "./ingest-pending-files";
import cronReviewMemories from "./review-memories";
import registerCronJob from "./register-cron-job";

export default function cron() {
    if (process.env.NODE_ENV == "production" && !process.env.MAIN_SERVER) {
        return;
    }

    bunext.bunextLog.watch(`Running Cron Services ...`);

    registerCronJob({
        title: "heartbeat",
        schedule: "@hourly",
        task: cronHeartbeat,
        run_on_start: true,
    });

    registerCronJob({
        title: "prune-bots-queue",
        schedule: "@daily",
        task: pruneBotsQueue,
    });

    registerCronJob({
        title: "clear-job-steps",
        schedule: "*/5 * * * *",
        task: cronClearJobSteps,
        quiet: true,
    });

    registerCronJob({
        title: "review-memories",
        schedule: "*/5 * * * *",
        task: cronReviewMemories,
        quiet: true,
    });

    registerCronJob({
        title: "prune-bot-hook-events",
        schedule: "@daily",
        task: pruneBotHookEvents,
    });

    registerCronJob({
        title: "prune-bot-traces",
        schedule: "@daily",
        task: pruneBotTraces,
    });

    registerCronJob({
        title: "sync-connectors",
        schedule: "*/15 * * * *",
        task: syncConnectors,
        quiet: true,
    });

    registerCronJob({
        title: "prune-connector-requests",
        schedule: "@daily",
        task: pruneConnectorRequests,
    });

    registerCronJob({
        title: "sync-services",
        schedule: "* * * * *",
        task: cronSyncServices,
        run_on_start: true,
        quiet: true,
    });

    registerCronJob({
        title: "sync-custom-containers",
        schedule: "* * * * *",
        task: cronSyncCustomContainers,
        run_on_start: true,
        quiet: true,
    });

    registerCronJob({
        title: "prune-asks",
        schedule: "@daily",
        task: cronPruneAsks,
    });

    registerCronJob({
        title: "prune-bot-processes",
        schedule: "@daily",
        task: cronPruneBotProcesses,
    });

    registerCronJob({
        title: "prune-orphan-media",
        schedule: "@daily",
        task: cronPruneOrphanMedia,
    });

    registerCronJob({
        title: "prune-computer-caches",
        schedule: "@daily",
        task: cronPruneComputerCaches,
    });

    registerCronJob({
        title: "prune-computer-homes",
        schedule: "@daily",
        task: cronPruneComputerHomes,
    });

    registerCronJob({
        title: "prune-logs",
        schedule: "@daily",
        task: pruneLogs,
    });

    registerCronJob({
        title: "warn-computer-workspaces",
        schedule: "@daily",
        task: cronWarnComputerWorkspaces,
        quiet: true,
    });

    registerCronJob({
        title: "sync-notify-watchers",
        schedule: "*/5 * * * *",
        task: syncNotifyWatchers,
        quiet: true,
    });

    registerCronJob({
        title: "sync-harness-models",
        schedule: "@hourly",
        task: cronSyncHarnessModels,
        run_on_start: true,
    });

    registerCronJob({
        title: "sync-computers",
        schedule: "*/5 * * * *",
        task: syncComputers,
        run_on_start: true,
    });

    registerCronJob({
        title: "sync-app-networks",
        schedule: "*/5 * * * *",
        task: cronSyncAppNetworks,
        quiet: true,
    });

    registerCronJob({
        title: "sync-mcp-servers",
        schedule: "@hourly",
        task: syncMcpServers,
    });

    registerCronJob({
        title: "run-cron-jobs",
        schedule: "* * * * *",
        task: runCronJobs,
        run_on_start: true,
        quiet: true,
    });

    registerCronJob({
        title: "ingest-pending-files",
        schedule: "*/10 * * * *",
        task: ingestPendingFiles,
        quiet: true,
    });
}
