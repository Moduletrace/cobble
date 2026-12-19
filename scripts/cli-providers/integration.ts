// Run in a separate process with a disposable database. No installed CLI is used.
import assert from "node:assert/strict";
import { mkdtemp, chmod, rm } from "node:fs/promises";
import { z } from "zod";
import { handle } from "../../cli-providers/server";
import { closeStandbys } from "../../cli-providers/standby";

async function exercise(dir: string) {
    const { default: db } = await import("@moduletrace/bun-sqlite");
    const file = (await db.sql<{ file: string }>({ sql: "PRAGMA database_list" })).payload?.[0]?.file;
    assert.equal(file, dir + "/cobble");
    async function sql(statement: string) {
        const reply = await db.sql<{ id: number; model_id?: number; slug?: string; name?: string; context_length?: number }>({ sql: statement });
        assert(reply.success, String(reply.error));
        return reply.payload ?? [];
    }
    await sql("INSERT INTO users (id) VALUES (1)");
    await sql("INSERT INTO user_types (user_id,user_type) VALUES (1,'super_admin')");
    const { default: save } = await import("@/src/functions/backend/db/harness/save-harness-provider");
    const { default: sync } = await import("@/src/functions/backend/db/harness/sync-harness-provider-models");
    const { default: select } = await import("@/src/functions/backend/db/harness/save-harness-setting");
    const { default: run } = await import("@/src/harness/text/run-text-loop");
    const { default: send } = await import("@/src/harness/tools/bot/send-reply-tool");
    const { runWithHarnessUsageScope } = await import("@/src/harness/usage/harness-usage-scope");
    await sql("INSERT INTO users (id) VALUES (2)");
    await sql("INSERT INTO user_types (user_id,user_type) VALUES (2,'member')");
    const { default: candidates } = await import("@/src/harness/resolve/resolve-harness-candidates");
    for (const kind of ["codex", "claude-code"] as const) {
        const provider = await save({ kind, enabled: true });
        assert.equal(provider.base_url, "");
        await assert.rejects(save({ kind, enabled: true }), /already configured/);
        await sync({ provider });
        const query = "SELECT id FROM harness_models WHERE provider_id=" + provider.id + " AND free=0";
        const id = (await sql(query))[0]!.id;
        await sync({ provider });
        assert.equal((await sql(query))[0]!.id, id);
        await select({ harness: "text", model_id: id, enabled: true, fallback: false });
        for (const user_id of [1, 2]) {
            const output = await runWithHarnessUsageScope({ scope: { user_id }, task: () => run({
                system: "Read the code and reply.",
                messages: [{ role: "user", content: "What is my code?" }],
                tools: [{ name: "read_memory", description: "Read code", schema: z.object({}), run: async () => "stone123" },
                    send({ user_id, bot_id: 1, session_id: 1, computers: [], plan_mode: true })],
                require_closing_answer: true, max_steps: 4,
            }) });
            assert.equal(output.text, "stone123");
        }
        assert.equal((await sql("SELECT id FROM token_usages WHERE user_id=2 AND prompt_tokens=12")).length, kind === "codex" ? 2 : 4);

        // A second account of the same CLI: its own folder, its own row.
        const account = (kind === "codex" ? "a" : "b").repeat(32);
        const folder = `${dir}/accounts/${kind}/${account}`;
        await assert.rejects(save({ kind, enabled: true, cli_account: account }), /Sign in/);
        await Bun.write(folder + "/signed-in", "1");
        const second = await save({ kind, enabled: true, cli_account: account });
        assert.equal(second.cli_account, account);
        assert.notEqual(second.name, provider.name);
        await assert.rejects(save({ kind, enabled: true, cli_account: account }), /already added/);
        await sync({ provider: second });
        const second_model = (await sql("SELECT id FROM harness_models WHERE provider_id=" + second.id + " AND free=0"))[0]!.id;
        const { default: pick } = await import("@/src/functions/backend/db/harness/grab-model-candidate");
        const { chat: send_turn } = await import("@/src/harness/providers/cli/client");
        await rm(dir + "/used", { force: true });
        await rm(folder + "/used", { force: true });
        await send_turn({ candidate: await pick({ model_id: second_model, harness: "text" }),
            messages: [{ role: "user", content: "Hi" }], signal: new AbortController().signal });
        assert(await Bun.file(folder + "/used").exists(), "the turn ran on the second account's folder");
        assert(!await Bun.file(dir + "/used").exists(), "the default login was not used");
        const { default: remove } = await import("@/src/functions/backend/db/harness/delete-harness-provider");
        await remove({ provider_id: Number(second.id) });
        assert(!await Bun.file(folder + "/signed-in").exists(), "deleting the row removed its sign-in");
        await select({ harness: "text", model_id: id, enabled: true, fallback: false });
    }
    assert.equal((await sql("SELECT id FROM token_usages WHERE user_id=1 AND prompt_tokens=12")).length, 4);

    // A name change updates the existing pick. Generation still sends the slug.
    const opencode = await save({ kind: "opencode", enabled: true, cli_account: "d".repeat(32) });
    const query = "SELECT id, slug, name FROM harness_models WHERE provider_id=" + opencode.id;
    await sync({ provider: opencode });
    const [before] = await sql(query);
    assert(before);
    assert.equal(before.name, "opencode/deepseek-v4.1-flash-free (CLI)");
    await Bun.write(dir + "/renamed", "1");
    await sync({ provider: opencode });
    const [after] = await sql(query);
    assert.deepEqual(after, { ...before, name: "DeepSeek V4.1 Flash 1214 Free (CLI)" });
    const { default: grabModel } = await import("@/src/functions/backend/db/harness/grab-model-candidate");
    const { chat: sendOpenCode } = await import("@/src/harness/providers/cli/client");
    await assert.rejects(sendOpenCode({
        candidate: await grabModel({ model_id: before.id, harness: "text" }),
        messages: [{ role: "user", content: "Hi" }], signal: new AbortController().signal,
    }), { status: 429, retryable: true, provider_wide: true });

    // A CLI with no default login: a row only for an account that signed in,
    // to a service it picked, and its turns run in that account's folder.
    const restore = (await sql("SELECT model_id FROM harness_settings WHERE harness='text'"))[0]!.model_id;
    await assert.rejects(save({ kind: "pi", enabled: true }), /Sign in/);
    const pi_account = "c".repeat(32);
    const pi_folder = `${dir}/accounts/pi/${pi_account}`;
    await assert.rejects(save({ kind: "pi", enabled: true, cli_account: pi_account }), /Sign in/);
    await Bun.write(pi_folder + "/cobble.json", JSON.stringify({ service: "github-copilot" }));
    await Bun.write(pi_folder + "/signed-in", "github-copilot");
    const pi = await save({ kind: "pi", enabled: true, cli_account: pi_account });
    await sync({ provider: pi });
    const pi_models = await sql("SELECT id, slug, context_length FROM harness_models WHERE provider_id=" + pi.id);
    assert.deepEqual(pi_models.map(row => [row.slug, row.context_length]), [["github-copilot/fake-pi", 64000]]);
    await select({ harness: "text", model_id: pi_models[0]!.id, enabled: true, fallback: false });
    const { warmCli } = await import("@/src/harness/providers/cli/client");
    const [selected] = await candidates({ harness: "text" });
    assert(selected);
    await warmCli({ candidate: selected });
    await warmCli({ candidate: selected });
    for (let i = 0; i < 100 && !await Bun.file(pi_folder + "/waiting").exists(); i++) await Bun.sleep(20);
    const waiting = await Bun.file(pi_folder + "/waiting").text();
    assert(!await Bun.file(pi_folder + "/used").exists(), "no message submitted by warmup");
    const pi_output = await runWithHarnessUsageScope({ scope: { user_id: 1 }, task: () => run({
        system: "Read the code and reply.",
        messages: [{ role: "user", content: "What is my code?" }],
        tools: [{ name: "read_memory", description: "Read code", schema: z.object({}), run: async () => "stone123" },
            send({ user_id: 1, bot_id: 1, session_id: 1, computers: [], plan_mode: true })],
        require_closing_answer: true, max_steps: 4,
    }) });
    assert.equal(pi_output.text, "stone123");
    assert.equal(await Bun.file(pi_folder + "/first").text(), waiting, "the waiting CLI answered the first turn");
    closeStandbys();
    assert(await Bun.file(pi_folder + "/used").exists(), "Pi ran on its account's folder");
    await select({ harness: "text", model_id: restore ?? null, enabled: true, fallback: false });
    // Disabling a provider still interrupts active work and allows fallback.
    const { chat } = await import("@/src/harness/providers/cli/client");
    const [candidate] = await candidates({ harness: "text" });
    assert(candidate);
    const running = chat({ candidate, messages: [{ role: "user", content: "wait" }], signal: new AbortController().signal });
    const stopped = assert.rejects(running, /disabled/);
    for (let i = 0; i < 100 && !await Bun.file(dir + "/started").exists(); i++) await Bun.sleep(20);
    assert(await Bun.file(dir + "/started").exists());
    await sql("INSERT INTO users (id) VALUES (3)");
    await Bun.sleep(1200);
    assert.equal((await candidates({ harness: "text" }))[0]?.provider.id, candidate.provider.id);
    await sql("UPDATE harness_providers SET enabled=0 WHERE id=" + candidate.provider.id);
    await stopped;
    await assert.rejects(candidates({ harness: "text" }), { code: "unavailable" });
    await sql("INSERT INTO harness_providers(id,kind,name,base_url,enabled) VALUES(99,'custom','Offline fixture','https://example.invalid',1)");
    await sql("INSERT INTO harness_models(id,provider_id,slug,name,available,free,input_modalities,output_modalities,supports_tools) SELECT 99,99,'backup','backup',1,0,input_modalities,output_modalities,1 FROM harness_models LIMIT 1");
    await sql("UPDATE harness_settings SET options = '{\"fallback_model_ids\":[99]}' WHERE harness='text'");
    const backups = await candidates({ harness: "text" });
    assert.deepEqual(backups.map(c => [c.provider.kind, c.source]), [["custom", "fallback"]]);
}

if (import.meta.main) {
    const dir = await mkdtemp("/tmp/cobble-cli-check-");
    try {
        const schema = Bun.spawnSync([process.execPath, "run", "db:schema"], {
            env: { ...process.env, DB_DIR: dir }, stdout: "ignore",
        });
        assert.equal(schema.exitCode, 0);
        await Bun.write(dir + "/opencode", `#!${process.execPath}
const args = Bun.argv.slice(2);
const slug = "opencode/deepseek-v4.1-flash-free";
if (args.includes("--version")) { console.log("1.19.6"); process.exit(); }
if (args[0] === "models") {
    console.log(slug);
    if (await Bun.file(process.env.HOME + "/renamed").exists())
        console.log(JSON.stringify({name:"DeepSeek V4.1 Flash 1214 Free"}));
    process.exit();
}
if (args[0] !== "run" || args[args.indexOf("-m") + 1] !== slug) process.exit(7);
console.log(JSON.stringify({type:"error",error:{data:{message:"Free usage limit reached. Free models work in OpenCode (https://opencode.ai)"}}}));
process.exit(1);
`);
        await chmod(dir + "/opencode", 0o700);
        await Bun.write(dir + "/pi", `#!${process.execPath}
const args = Bun.argv.slice(2);
const home = process.env.PI_CODING_AGENT_DIR;
if (args.includes("--version")) { console.log("1.10.0"); process.exit(); }
if (args[0] === "auth") process.exit(home && (await Bun.file(home + "/signed-in").text().catch(() => "")) === args.at(-1) ? 0 : 1);
if (args.includes("rpc")) {
    console.log(JSON.stringify({type:"response",command:"get_available_models",success:true,data:{models:[
        {id:"fake-pi",provider:"github-copilot",contextWindow:64000},{id:"other",provider:"xai"}]}}));
    await Bun.sleep(30000);
}
for (const flag of ["--no-tools","--no-extensions","--no-mcp","--no-skills","--no-session"]) if (!args.includes(flag)) process.exit(7);
await Bun.write(home + "/waiting", String(process.pid));
const input = JSON.parse((await Bun.stdin.text()).trim().split("\\n").at(-1));
if (!await Bun.file(home + "/first").exists()) await Bun.write(home + "/first", String(process.pid));
await Bun.write(home + "/used", "1");
const known = input.messages.some(m => m.role==="tool" && m.content.includes("stone123"));
const output = {text:null, tool_calls:[known
    ? {name:"send_reply", arguments:JSON.stringify({status:"done",message:"stone123"})}
    : {name:"read_memory", arguments:"{}"}]};
console.log(JSON.stringify({type:"message_end",message:{role:"assistant",stopReason:"stop",
    content:[{type:"text",text:JSON.stringify(output)}],usage:{input:12,output:4}}}));
`);
        await chmod(dir + "/pi", 0o700);
        for (const executable of ["claude", "codex"]) {
            const path = dir + "/" + executable;
            await Bun.write(path, `#!${process.execPath}
const args = Bun.argv.slice(2);
if (args.includes("--version")) { console.log(Bun.argv[1].endsWith("claude") ? "2.1.346" : "0.177.3"); process.exit(); }
const home = process.env.CODEX_HOME || process.env.CLAUDE_CONFIG_DIR;
if (args.includes("status")) process.exit(!home || await Bun.file(home + "/signed-in").exists() ? 0 : 1);
if (args.includes("debug")) {
    console.log(JSON.stringify({models:[{slug:"fake-codex",visibility:"list",context_window:128000}]}));
    process.exit();
}
await Bun.write((home || process.env.HOME) + "/used", "1");
const input = JSON.parse((await Bun.stdin.text()).trim().split("\\n").at(-1));
if (input.messages[0]?.content === "wait") {
    await Bun.write(process.env.HOME + "/started", "1");
    await Bun.sleep(5000);
}
const known = input.messages.some(m => m.role==="tool" && m.content.includes("stone123"));
const output = {text:null, tool_calls:[known
    ? {name:"send_reply", arguments:JSON.stringify({status:"done",message:"stone123"})}
    : {name:"read_memory", arguments:"{}"}]};
const usage = {input_tokens:12,output_tokens:4};
if (args.includes("--json")) {
    console.log(JSON.stringify({type:"item.completed",item:{type:"agent_message",text:JSON.stringify(output)}}));
    console.log(JSON.stringify({type:"turn.completed",usage}));
} else console.log(JSON.stringify({type:"result",subtype:"success",structured_output:output,usage}));
`);
            await chmod(path, 0o700);
        }
        process.env.DB_DIR = dir;
        process.env.COBBLE_CLI_SOCKET = dir + "/test.sock";
        process.env.PATH = dir;
        process.env.HOME = dir;
        const server = Bun.serve({ unix: process.env.COBBLE_CLI_SOCKET, fetch: handle });
        try { await exercise(dir); } finally { closeStandbys(); await server.stop(true); }
        console.log("Claude Code, Codex and Pi passed the full text loop.");
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}
