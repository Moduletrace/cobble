import assert from "node:assert/strict";
import { appendFile, writeFile } from "node:fs/promises";
import db from "@moduletrace/bun-sqlite";
import type { Provider } from "../../packages/cli-provider-protocol";
import { outcome, summary } from "./live-results";
import { cliStatus } from "@/src/harness/providers/cli/client";
import sync from "@/src/functions/backend/db/harness/sync-harness-provider-models";
import select from "@/src/functions/backend/db/harness/save-harness-setting";
import { runWithHarnessUsageScope } from "@/src/harness/usage/harness-usage-scope";
import { scenarios, exercise } from "./scenarios";
import { cases, check } from "./live-cases";

import { control } from "./check-controls";
import { sql } from "./live-db";

type Options = {
    providers: readonly Provider[];
    repeats: number;
    model?: string;
    suite: string;
    report?: string;
    dir: string;
    handle: typeof import("../../cli-providers/server").handle;
};

export async function run({
    providers,
    repeats,
    model,
    suite,
    report = "cli-live-" + Date.now() + ".jsonl",
    dir,
    handle,
}: Options) {
    assert.equal((await sql("PRAGMA database_list"))[0]?.file, dir + "/cobble");
    const selected = cases.filter(
        (c) =>
            ["full", "reliability"].includes(suite) ||
            c.group === suite ||
            c.name === suite ||
            (suite === "smoke" && c.smoke),
    );
    const probes = [
        ...(["full", "reliability", "protocol"].includes(suite) ? scenarios : []),
        ...(["full", "reliability", "controls"].includes(suite) ? (["cancel", "native"] as const) : []),
    ];
    assert(selected.length || probes.length || suite === "preflight", "Unknown suite");
    await writeFile(report, "", { flag: "wx", mode: 0o600 });
    console.log("Report", report);
    await sql("INSERT INTO users (id) VALUES (1),(2)");
    await sql("INSERT INTO user_types (user_id,user_type) VALUES (1,'super_admin'),(2,'member')");
    await sql("INSERT INTO bots (id,user_id,name) VALUES (1,1,'Quartz')");
    await sql("INSERT INTO bots (id,user_id,name) VALUES (2,1,'Jade')");
    await sql("INSERT INTO workspaces (id,user_id,name) VALUES (1,1,'Office')");
    await sql("INSERT INTO workspace_bots (workspace_id,bot_id) VALUES(1,2)");
    await sql("INSERT INTO bot_sessions (id,user_id,bot_id) VALUES(1,1,1)");
    const stop = new AbortController();
    process.once("SIGINT", () => stop.abort());
    let failure = "";
    let calls: unknown[] = [];
    let expected = "";
    const server = Bun.serve({
        unix: dir + "/live.sock",
        async fetch(req) {
            if (!req.url.endsWith("/generate")) return handle(req);
            const input = await req.clone().json();
            assert.equal(input.provider + "/" + input.model, expected);
            const response = await handle(req);
            const data = await response.clone().json();
            if (data.error) failure = data.error;
            calls.push({
                ms: data.duration_ms,
                error: data.error,
                usage: data.usage,
                tools: data.tool_calls?.map((t: { name: string }) => t.name),
            });
            return response;
        },
    });
    const results: (ReturnType<typeof summary> & { provider: Provider; model: string })[] = [];
    try {
        for (const [index, provider] of providers.entries()) {
            if (stop.signal.aborted) break;
            let version = "",
                slug = model ?? "";
            const statuses: string[] = [];
            const total = repeats * (selected.length + probes.length);
            function finish() {
                results.push({ provider, model: slug, ...summary(statuses, total) });
            }
            async function record(scenario: string, status: string, start: number, iteration = 0) {
                if (status !== "PASS") process.exitCode = 1;
                if (iteration) statuses.push(status);
                const row = {
                    provider,
                    version,
                    model: slug,
                    suite,
                    planned: total,
                    scenario,
                    iteration,
                    status,
                    ms: Date.now() - start,
                    calls,
                };
                await appendFile(report, JSON.stringify(row) + "\n");
                console.log(provider, slug, scenario, status, row.ms + "ms");
            }
            const start = Date.now();
            calls = [];
            try {
                const info = await cliStatus(provider, true);
                version = info.cli_version;
                slug ||=
                    info.models.find(
                        (m) =>
                            m ===
                            (
                                { codex: "gpt-5.6-luna", "claude-code": "sonnet", copilot: "gpt-5.6-luna" } as Record<
                                    string,
                                    string
                                >
                            )[provider],
                    ) ??
                    info.models[0] ??
                    "";
                const status = !info.installed
                    ? "BLOCKED"
                    : !info.authenticated
                      ? "UNAUTHENTICATED"
                      : !info.models.includes(slug)
                        ? "MODEL_UNAVAILABLE"
                        : "PASS";
                if (status !== "PASS" || !total) {
                    await record("preflight", status, start);
                    if (total) finish();
                    continue;
                }
                expected = provider + "/" + slug;
                const id = index + 1;
                await sql("UPDATE harness_providers SET enabled=0");
                await sql("INSERT INTO harness_providers(id,kind,name,base_url,enabled) VALUES(?,?,?,'',1)", [
                    id,
                    provider,
                    provider,
                ]);
                const result = await db.sql<import("@/db/types/db").BUN_SQLITE_COBBLE_HARNESS_PROVIDERS>({
                    sql: "SELECT * FROM harness_providers WHERE enabled=1",
                });
                await sync({ provider: result.payload![0]! });
                const row = (await sql("SELECT id FROM harness_models WHERE provider_id=? AND slug=?", [id, slug]))[0];
                assert(row);
                await select({ harness: "text", model_id: row.id, enabled: true, fallback: false });
            } catch (e) {
                console.error(e instanceof Error ? e.stack?.split("\n").find((s) => s.includes("live-run.ts")) : "setup");
                await record("preflight", "BLOCKED", start);
                if (total) finish();
                continue;
            }
            runs: for (let i = 1; i <= repeats; i++) {
                for (const c of [...selected, ...probes]) {
                    if (stop.signal.aborted) break runs;
                    const name = typeof c === "string" ? "protocol." + c : c.name;
                    const began = Date.now();
                    failure = "";
                    calls = [];
                    const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(180000)]);
                    let status = "PASS";
                    try {
                        if (c === "cancel" || c === "native") calls.push(await control(provider, slug, signal, c));
                        else if (typeof c === "string") {
                            const metrics: Parameters<typeof exercise>[4] = [];
                            calls = metrics;
                            await exercise(provider, slug, signal, c, metrics);
                        } else {
                            await runWithHarnessUsageScope({ scope: { user_id: 1 }, task: () => check(c, signal, dir) });
                            assert(calls.length);
                        }
                        if (failure) throw Error();
                    } catch (e) {
                        status = outcome(e, failure, signal);
                    }
                    await record(name, status, began, i);
                    if (["UNAUTHENTICATED", "QUOTA_EXHAUSTED", "FAIL_PROCESS", "INTERRUPTED"].includes(status)) break runs;
                }
            }
            finish();
        }
    } finally {
        await server.stop(true);
    }
    if (results.length) console.table(results);
    if (stop.signal.aborted) process.exitCode = 130;
}
