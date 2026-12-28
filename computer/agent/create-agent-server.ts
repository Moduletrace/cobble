import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AgentState } from "./agent-state";
import { AgentConfig } from "./config";
import handleExec from "./handle-exec";
import handleFileDownload from "./handle-file-download";
import handleFileStat from "./handle-file-stat";
import handleFileWrite from "./handle-file-write";
import handleFileWriteStream from "./handle-file-write-stream";
import handleBrowserTabs from "./handle-browser-tabs";
import handleScreen from "./handle-screen";
import handleUsage from "./handle-usage";
import isAuthorized from "./is-authorized";
import isPortAnswering from "./is-port-answering";
import log from "./log";
import bridgeLoopbackSocket from "./bridge-loopback-socket";
import bridgeVncSocket from "./bridge-vnc-socket";
import type { BrowserParking } from "./create-browser-parking";
import type { PhoneScreen } from "./create-phone-screen";
import proxyLoopback from "./proxy-loopback";
import sendJson from "./send-json";
import serveStaticFile from "./serve-static-file";

type Shared = {
    parking: BrowserParking;
    phone_screen: PhoneScreen;
};

/**
 * The agent's one port:
 *
 * - `GET /health` (open): 200 once the browser and its tools answer.
 * - `GET /api/info`, `POST /api/exec`, `GET /api/files/stat|download`,
 *   `POST /api/files/write`: the app's shell and file access, as gem or
 *   as a worker bot's own account (`run_as`).
 * - `GET /api/usage`: how much the workspace holds.
 * - `GET /api/browser-tabs`: the open tabs that don't respond.
 * - `GET|POST /api/screen`: the screen lent to a phone's view, and back.
 * - `/mcp`: Playwright MCP, driving the computer's browser.
 * - `/desktop/` and its `/desktop/websockify` websocket: the screen
 *   (noVNC over Xvnc), Chrome's whole window.
 * - `/terminal/` and its websocket: a shell in the browser (ttyd).
 *
 * Everything but the health check needs the computer's token. Browser
 * tool calls and screen views wake a parked browser first (`parking`), and
 * a tool call never meets a phone-sized screen (`phone_screen`).
 */
export default function createAgentServer({ parking, phone_screen }: Shared) {
    const server = createServer((req, res) => {
        route({ req, res, parking, phone_screen }).catch((error) => {
            log({ name: "agent", message: `${req.method} ${req.url} failed: ${error?.message || error}` });

            if (!res.headersSent) sendJson({ res, status: 500, body: { error: String(error?.message || error) } });
            else res.destroy();
        });
    });

    server.on("upgrade", (req, socket, head) => {
        const pathname = new URL(req.url || "/", "http://agent").pathname;

        const authorized = isAuthorized({ headers: req.headers, token: AgentConfig.Token });

        if (authorized && pathname == "/desktop/websockify") {
            const watching = parking.watch();
            const watching_screen = phone_screen.watch();

            socket.once("close", watching.done);
            socket.once("close", watching_screen.done);
            bridgeVncSocket({ req, socket, head, port: AgentConfig.VncPort });
            return;
        }

        if (authorized && pathname.startsWith("/terminal/")) {
            bridgeLoopbackSocket({ req, socket, head, port: AgentConfig.TerminalPort });
            return;
        }

        socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    });

    /**
     * Commands and event streams can run long; the app keeps its own
     * timeouts.
     */
    server.requestTimeout = 0;
    server.headersTimeout = 60_000;

    return server;
}

async function route({ req, res, parking, phone_screen }: { req: IncomingMessage; res: ServerResponse } & Shared) {
    const { pathname } = new URL(req.url || "/", "http://agent");

    if (pathname == "/health") {
        const [cdp_port, mcp_port] = await Promise.all([
            isPortAnswering({ url: `http://127.0.0.1:${AgentConfig.CdpPort}/json/version` }),
            isPortAnswering({ url: `http://127.0.0.1:${AgentConfig.McpPort}/mcp` }),
        ]);

        const browser = cdp_port && AgentState.cdp_responsive;
        const mcp = mcp_port && AgentState.mcp_responsive;
        return sendJson({ res, status: browser && mcp ? 200 : 503, body: { ok: browser && mcp, browser, mcp } });
    }

    if (!isAuthorized({ headers: req.headers, token: AgentConfig.Token })) {
        return sendJson({ res, status: 401, body: { error: "Unauthorized" } });
    }

    if (pathname == "/mcp" || pathname.startsWith("/mcp/")) {
        // A GET is the session's event stream, open for as long as the
        // session: only calls hold parking off while they run.
        const holding = req.method == "GET" ? undefined : parking.hold();

        if (holding) res.once("close", holding.done);

        await parking.wake();

        if (req.method != "GET") {
            const screen = await phone_screen.hold();

            if (res.closed) screen.done();
            else res.once("close", screen.done);
        }

        return proxyLoopback({ req, res, port: AgentConfig.McpPort, unavailable: "The browser tools aren't answering yet." });
    }

    if (pathname == "/terminal") {
        res.writeHead(302, { location: "terminal/" }).end();
        return;
    }

    if (pathname.startsWith("/terminal/")) {
        return proxyLoopback({ req, res, port: AgentConfig.TerminalPort, unavailable: "The shell isn't answering yet." });
    }

    if (pathname == "/" || pathname == "/desktop") {
        res.writeHead(302, { location: "desktop/" }).end();
        return;
    }

    if (pathname == "/desktop/") return serveStaticFile({ res, root: AgentConfig.NoVncDir, name: "vnc.html" });
    if (pathname.startsWith("/desktop/")) {
        return serveStaticFile({ res, root: AgentConfig.NoVncDir, name: pathname.slice("/desktop/".length) });
    }

    if (pathname == "/api/info" && req.method == "GET") {
        return sendJson({
            res,
            body: {
                home_dir: AgentConfig.Home,
                workspace_dir: AgentConfig.WorkspaceDir,
                user: AgentConfig.User,
                workers_guarded: AgentState.workers_guarded,
                browser: {
                    binary: AgentState.browser_binary,
                    version: AgentState.browser_version,
                    sandbox: AgentState.browser_sandbox,
                },
            },
        });
    }

    if (pathname == "/api/exec" && req.method == "POST") return handleExec({ req, res });
    if (pathname == "/api/files/stat" && req.method == "GET") return handleFileStat({ req, res });
    if (pathname == "/api/files/download" && req.method == "GET") return handleFileDownload({ req, res });
    if (pathname == "/api/files/write" && req.method == "POST") return handleFileWrite({ req, res });
    if (pathname == "/api/files/write-stream" && req.method == "POST") return handleFileWriteStream({ req, res });
    if (pathname == "/api/usage" && req.method == "GET") return handleUsage({ req, res });
    if (pathname == "/api/screen" && (req.method == "GET" || req.method == "POST")) {
        return handleScreen({ req, res, phone_screen });
    }
    if (pathname == "/api/browser-tabs" && req.method == "GET") return handleBrowserTabs({ req, res });

    sendJson({ res, status: 404, body: { error: "Not Found" } });
}
