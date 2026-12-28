import bunext from "@moduletrace/bunext";
import handleMediaServer from "./functions/server/media/handle-media-server";
import cron from "./cron";
import { websocket } from "./websocket";
import userAuth from "./functions/backend/auth/user-auth";
import type { WebSocketSession } from "./websocket/types";
import { logError, grabRequestIP } from "./functions/backend/logger";
import botProcesses from "./bot-processes";
import botsQueue from "./bots-queue";
import fileIngest from "./file-ingest";
import liveRelay from "./live-relay";
import enableForeignKeys from "./functions/backend/db/enable-foreign-keys";
import migrateBotTypes from "./functions/backend/db/bot-types/migrate-bot-types";
import migrateLlmLogs from "./functions/backend/db/logs/migrate-llm-logs";
import clearImplicitSessionLinks from "./functions/backend/db/bot-sessions/clear-implicit-session-links";
import failInterruptedS3Moves from "./functions/backend/db/s3-buckets/fail-interrupted-s3-moves";
import closeOrphanBotTasks from "./functions/backend/db/bots-queue/close-orphan-bot-tasks";
import migrateChatroomsToAsks from "./functions/backend/db/bot-sessions/migrate-chatrooms-to-asks";
import migrateHookSilence from "./functions/backend/db/bot-hooks/migrate-hook-silence";
import migrateFaceWorkspaces from "./functions/backend/db/bots/migrate-face-workspaces";
import adoptChattedHookSessions from "./functions/backend/db/bot-hooks/adopt-chatted-hook-sessions";
import dropStoredFileText from "./functions/backend/db/stored-text/drop-stored-file-text";
import syncKnowledgebaseFts from "./functions/backend/db/knowledgebases/fts/sync-knowledgebase-fts";
import flushBootLogs from "./functions/backend/backups/flush-boot-logs";
import handleComputerProxy from "./functions/server/computers/handle-computer-proxy";
import handleSshDesktop from "./functions/server/computers/handle-ssh-desktop";
import handleSshTerminal from "./functions/server/computers/handle-ssh-terminal";
import handleGraphicsRequest from "./functions/server/graphics/handle-graphics-request";
import handlePwaFile from "./functions/server/pwa/handle-pwa-file";
import handleInstallIconFile from "./functions/server/pwa/handle-install-icon-file";
import handleBuildInfo from "./functions/server/pwa/handle-build-info";
import handlePrecacheGate from "./functions/server/pwa/handle-precache-gate";
import grabPrecacheManifest from "./functions/server/pwa/grab-precache-manifest";
import compressResponse from "./functions/server/compress-response";
import { ComputerProxyPrefix } from "./dict/computer-dict";
import ensureDockerNetwork from "./functions/backend/docker/ensure-docker-network";
import syncAppNetworks from "./functions/backend/docker/sync-app-networks";
import { ensureVapidKeys } from "./push/vapid";
import isSameOriginUpgrade from "./utils/is-same-origin-upgrade";
import { setRequestPeerIP } from "./utils/request-peer-ip";
import { AppData } from "./data/app-data";

declare global {}

const WEBSOCKET_ENDPOINT = "/ws";

const development = process.env.NODE_ENV == "development";
const port = process.env.PORT || 7227;

await enableForeignKeys();
await flushBootLogs().catch(() => {});
await migrateBotTypes().catch((error) =>
    logError({ title: "Could not migrate bot types", error }).catch(() => {}),
);
await migrateLlmLogs().catch((error) =>
    logError({
        title: "Could not move model failures to the LLM logs",
        error,
    }).catch(() => {}),
);
await clearImplicitSessionLinks().catch((error) =>
    logError({ title: "Could not clear implicit session links", error }).catch(
        () => {},
    ),
);
await closeOrphanBotTasks().catch((error) =>
    logError({ title: "Could not close orphaned bot tasks", error }).catch(
        () => {},
    ),
);
await failInterruptedS3Moves().catch((error) =>
    logError({ title: "Could not mark interrupted S3 renames", error }).catch(() => {}),
);
await migrateChatroomsToAsks().catch((error) =>
    logError({
        title: "Could not delete the sessions of old chatrooms",
        error,
    }).catch(() => {}),
);
await migrateHookSilence().catch((error) =>
    logError({
        title: "Could not make the existing hooks silent",
        error,
    }).catch(() => {}),
);
await migrateFaceWorkspaces().catch((error) =>
    logError({ title: "Could not place the existing bot faces", error }).catch(
        () => {},
    ),
);
await adoptChattedHookSessions().catch((error) =>
    logError({
        title: "Could not hand the hooks' used threads to their users",
        error,
    }).catch(() => {}),
);
await dropStoredFileText().catch((error) =>
    logError({ title: "Could not drop the stored file text", error }).catch(
        () => {},
    ),
);
await syncKnowledgebaseFts().catch((error) =>
    logError({
        title: "Could not sync the knowledgebase search index",
        error,
    }).catch(() => {}),
);
await bunext.bunextInit();

/**
 * The running build's id and files, read once: browsers whose build
 * cookie doesn't match get the loading page first (production only).
 */
const precache = grabPrecacheManifest();

if (precache) {
    bunext.bunextLog.info(
        `Build ${precache.build_id}: ${precache.files.length} files to precache`,
    );
}

/**
 * Web Push needs a key pair; the first start of the main install creates
 * it (in the Environment settings) so notifications work without setup.
 */
if (process.env.NODE_ENV != "production" || process.env.MAIN_SERVER) {
    await ensureVapidKeys().catch((error) =>
        logError({ title: "Could not prepare Web Push keys", error }).catch(
            () => {},
        ),
    );
}

/**
 * Computers are docker containers on this network, so the app doesn't
 * start without docker.
 */
try {
    await ensureDockerNetwork();
} catch (error) {
    await logError({ title: "Docker isn't available", error }).catch(() => {});
    console.error(
        `Can't start without docker: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
}

/**
 * The extra networks a super admin gave the app's container (Settings >
 * General). Recreating the container on an update drops them, so the app
 * joins them again itself. Never fatal.
 */
await syncAppNetworks().catch(() => {});

/**
 * The app always serves plain HTTP and leaves TLS to whatever sits in
 * front of it (a reverse proxy or tunnel). `isSecureRequest` reads the
 * proxy's `X-Forwarded-Proto` so cookies still get `Secure`.
 */
const server = Bun.serve({
    async fetch(req, server) {
        setRequestPeerIP({ req, ip: server.requestIP(req)?.address });

        try {
            const url = new URL(req.url);

            const pwa_file = await handlePwaFile({ pathname: url.pathname });

            if (pwa_file) return pwa_file;

            const install_icon = await handleInstallIconFile({
                pathname: url.pathname,
            });

            if (install_icon) return install_icon;

            const build_info = handleBuildInfo({ pathname: url.pathname });

            if (build_info) return build_info;

            /**
             * Graphics open in a frame inside the app, never as a page of
             * it, so the loading page never stands in for one.
             */
            const graphic = await handleGraphicsRequest({ req, url });

            if (graphic)
                return await compressResponse({ req, response: graphic });

            const loading_page = await handlePrecacheGate({ req, url });

            if (loading_page) return loading_page;

            if (url.pathname.startsWith("/media")) {
                try {
                    return await handleMediaServer({ req });
                } catch {
                    return new Response("Not Found", { status: 404 });
                }
            }

            if (
                url.pathname.startsWith(`${ComputerProxyPrefix}/`) &&
                url.pathname.endsWith("/ssh-terminal")
            ) {
                return await handleSshTerminal({ req, server });
            }

            if (
                url.pathname.startsWith(`${ComputerProxyPrefix}/`) &&
                url.pathname.endsWith("/ssh-desktop")
            ) {
                return await handleSshDesktop({ req, server });
            }

            if (url.pathname.startsWith(`${ComputerProxyPrefix}/`)) {
                return await handleComputerProxy({ req, server });
            }

            if (url.pathname === WEBSOCKET_ENDPOINT) {
                if (!isSameOriginUpgrade({ req })) {
                    return new Response("Forbidden", { status: 403 });
                }

                const session = await userAuth({ req });

                if (!session.user?.id) {
                    return new Response("Unauthorized", { status: 401 });
                }

                const upgraded = server.upgrade(req, {
                    data: {
                        user: session.user,
                        user_types: session.user_types ?? [],
                    } satisfies WebSocketSession,
                });

                if (!upgraded) {
                    return new Response("Upgrade failed", { status: 400 });
                }

                return;
            }

            const response = await bunext.bunextRequestHandler({ req, server });

            return response
                ? await compressResponse({ req, response })
                : response;
        } catch (error: any) {
            await logError({
                title: "Unhandled request error",
                error,
                metadata: { url: req.url, method: req.method },
                ip_address: grabRequestIP(req),
            }).catch(() => {});

            return Response.json(
                { success: false, msg: "Internal Server Error" },
                { status: 500 },
            );
        }
    },
    websocket,
    development,
    port,
    ...(process.env.COBBLE_CLI_DEV === "1" ? { hostname: "127.0.0.1" } : {}),
    /**
     * Fail loudly on a second dev server instead of letting Bun's default
     * port sharing split requests between an old and a new process.
     */
    reusePort: false,
    /**
     * 80 in development for its slow reloads and debugger pauses. In
     * production above Bun's 10s default: stopping a bot waits for its run
     * to say what it did (`AppData.BotStopSummaryMs`) before the plain
     * stopped line goes out.
     */
    idleTimeout: development ? 80 : 30,
    /**
     * Bun's own ~128 MB default sits in front of every route, uploads
     * included. The base64 upload routes allow up to
     * `AppData.BotAttachmentMaxRequestBodyMb`; a body past this cap 413s
     * at Bun before bunext or the handler sees it.
     */
    maxRequestBodySize: AppData.BotAttachmentMaxRequestBodyMb * 1024 * 1024,
});

bunext.bunextLog.info(
    `Server running on http://${server.hostname}:${server.port} ...`,
);

/**
 * Background services start after the server is up, and one failing to
 * start never takes the server (or the others) down with it.
 */
try {
    cron();
} catch (error) {
    logError({ title: "Cron couldn't start", error }).catch(() => {});
}

botProcesses().catch((error) =>
    logError({ title: "The background process watcher couldn't start", error }).catch(() => {}),
);
botsQueue().catch((error) =>
    logError({ title: "Bots queue couldn't start", error }).catch(() => {}),
);
fileIngest().catch((error) =>
    logError({ title: "File ingest couldn't start", error }).catch(() => {}),
);
liveRelay().catch((error) =>
    logError({ title: "Live relay couldn't start", error }).catch(() => {}),
);
