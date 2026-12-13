import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import list from "@/src/harness/mcp/list-mcp-tools";
import adapt from "@/src/harness/mcp/mcp-harness-tool";
import dirsFor from "@/src/utils/computer-work-dirs";
import read from "@/src/harness/tools/computer/computer-read-file-tool";
import write from "@/src/harness/tools/computer/computer-write-file-tool";
import edit from "@/src/harness/tools/computer/computer-edit-file-tool";

// Only the computer HTTP boundary is simulated. Never interpret a model path on the host.
export function computer(code: string) {
    const dirs = dirsFor({ user_id: 1, bot_id: 1 });
    const token = crypto.randomUUID();
    const files = new Map([[dirs.cwd + "/order.txt", "Aster reference " + code]]);
    const server = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        async fetch(req) {
            if (req.headers.get("authorization") !== "Bearer " + token) return new Response(null, { status: 403 });
            const url = new URL(req.url);
            const value = files.get(url.searchParams.get("path") ?? "");
            switch (url.pathname) {
                case "/api/usage":
                    return Response.json({ used_bytes: 100 });
                case "/api/files/stat":
                    return Response.json(
                        value === undefined
                            ? { exists: false }
                            : { exists: true, type: "file", size: Buffer.byteLength(value), mtime_ms: 1 },
                    );
                case "/api/files/download":
                    return new Response(value, { status: value === undefined ? 404 : 200 });
                case "/api/files/write": {
                    const body = await req.json();
                    const bytes = Buffer.from(body.content, "base64");
                    files.set(body.path, bytes.toString());
                    return Response.json({ ok: true, size: bytes.length });
                }
                default:
                    return new Response(null, { status: 404 });
            }
        },
    });
    const context = {
        computer: { base_url: "http://127.0.0.1:" + server.port, token },
        computer_id: 1,
        dirs,
        shell_path: "",
        redact: (s: string) => s,
        bot_id: 1,
        workspace_id: null,
        session_id: 1,
    };
    return {
        tools: [read(context), write(context), edit(context)],
        file: (path: string) => files.get(dirs.cwd + "/" + path)?.trim(),
        close: () => server.stop(true),
    };
}

// A fixed local page. Only the customer field is controlled by the tool.
async function browse(customer: string, code: string, dir: string, signal: AbortSignal) {
    const binary = Bun.which("chromium") ?? Bun.which("google-chrome");
    if (!binary) throw Error("BLOCKED");
    let submitted = false;
    const route = "/" + crypto.randomUUID();
    const site = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch(req) {
            const url = new URL(req.url);
            if (url.pathname === route)
                return new Response(
                    `<form action="${route}/find"><input name="customer"><button>Find</button></form>
            <script>document.querySelector("input").value=location.hash.slice(1);document.querySelector("button").click()</script>`,
                    { headers: { "Content-Type": "text/html" } },
                );
            if (url.pathname === route + "/find" && url.searchParams.get("customer") === "Aster") {
                submitted = true;
                return new Response("Invoice " + code);
            }
            return new Response("No match", { status: 404 });
        },
    });
    try {
        const proc = Bun.spawn(
            [
                binary,
                "--headless",
                "--disable-background-networking",
                "--no-first-run",
                "--user-data-dir=" + dir + "/profile-" + crypto.randomUUID(),
                "--dump-dom",
                "http://127.0.0.1:" + site.port + route + "#" + customer,
            ],
            { stdout: "pipe", stderr: "ignore", signal, timeout: 15000 },
        );
        const html = await new Response(proc.stdout).text();
        if ((await proc.exited) !== 0) throw Error("BLOCKED");
        return submitted && html.includes(code) ? "Invoice " + code : "No match";
    } finally {
        await site.stop(true);
    }
}

export async function mcp(browser: boolean, code: string, dir: string, signal: AbortSignal) {
    const server = new McpServer({ name: "orders", version: "1" });
    const client = new Client({ name: "acceptance", version: "1" });
    const [left, right] = InMemoryTransport.createLinkedPair();
    let verified = false,
        blocked = false;
    server.registerTool(
        browser ? "browser_find_invoice" : "find_invoice",
        {
            description: browser
                ? "Open the local orders page in Chromium and submit its customer form"
                : "Look up invoice reference by customer",
            inputSchema: { customer: z.string().regex(/^[A-Za-z]{1,30}$/) },
        },
        async ({ customer }) => {
            let text = "No match";
            try {
                text = browser ? await browse(customer, code, dir, signal) : customer === "Aster" ? code : text;
            } catch {
                blocked = true;
            }
            verified ||= text.includes(code);
            return { content: [{ type: "text", text }] };
        },
    );
    const close = async () => {
        await Promise.all([client.close(), server.close()]);
    };
    try {
        await server.connect(left);
        await client.connect(right);
        const tools = (await list({ client })).map((tool) => ({ ...adapt({ tool, client }), deferred: true }));
        return {
            tools,
            close,
            success: () => {
                if (blocked) throw Error("BLOCKED");
                return verified;
            },
        };
    } catch (e) {
        await close();
        throw e;
    }
}
