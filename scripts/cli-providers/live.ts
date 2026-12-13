import { mkdtemp, rm } from "node:fs/promises";
import { parseArgs } from "node:util";
import { kind, model } from "../../packages/cli-provider-protocol";
import { handle } from "../../cli-providers/server";

const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
        provider: { type: "string" },
        model: { type: "string" },
        suite: { type: "string", default: "smoke" },
        repeat: { type: "string" },
        report: { type: "string" },
    },
});
const providers = values.provider ? [kind.parse(values.provider)] : (["codex", "claude-code", "copilot"] as const);
if (values.model && !values.provider) throw Error("--model needs --provider");
if (values.model) model.parse(values.model);
const repeats = Number(values.repeat ?? (values.suite === "reliability" ? 3 : 1));
if (!Number.isInteger(repeats) || repeats < 1 || repeats > 20) throw Error("Expected 1–20 repetitions");
const dir = await mkdtemp("/tmp/cobble-live-");
process.env.DB_DIR = dir;
process.env.COBBLE_COPILOT_CACHE_HOME = dir + "/cache";
delete process.env.CLI_ACCOUNT;
process.env.COBBLE_CLI_SOCKET = dir + "/live.sock";
try {
    const schema = Bun.spawnSync([process.execPath, "run", "db:schema"], {
        env: { ...process.env, DB_DIR: dir },
        stdout: "ignore",
    });
    if (schema.exitCode) throw Error("Disposable schema failed");
    const { run } = await import("./live-run");
    await run({ providers, repeats, ...values, dir, handle });
} finally {
    await rm(dir, { recursive: true, force: true });
}
