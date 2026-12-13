import { services as protocolServices } from "../../packages/cli-provider-protocol";
import { CliFailure, failure, schema } from "../response";
import { exists, findFile, removeFiles, TurnRules } from "./shared";
import type { Account, Driver } from "./types";

/**
 * A Runtime config with nothing but the model: no tools, built-in tools,
 * skills, memory, questions, delegation, web search or beta features.
 * Never `--permission off`: mcode reads it as "allow everything".
 */
const Lockdown = `agents:
  default:
    persona:
      enabled: false
    tools: []
    builtinTools: []
    skills: []
    features:
      mavis: false
      delegation: false
      webSearch: false
memory:
  enabled: false
  proactive: false
askUser:
  enabled: false
skills:
  external:
    enabled: false
skillEvolve:
  enabled: false
beta:
  autoMemory: false
  skillEvolve: false
  browserBridge: false
  browserUseTooling: false
  mcodeTools: false
  ptc: false
  ptcScripts: false
  ptcStore: false
  pluginMarketplaces: false
  advisor: false
`;

function dataDir(account: Account) {
    return account.env.MINIMAX_DATA_DIR ?? `${account.env.HOME}/.minimax`;
}

export const minimaxCode: Driver = {
    provider: "minimax-code",
    title: "MiniMax Code",
    binary: "mcode",
    // The account's region: MiniMax runs a separate sign-in for each.
    services: protocolServices["minimax-code"],
    env: (dir) => (dir ? { MINIMAX_DATA_DIR: dir } : {}),
    async status(account) {
        // mcode keeps its sign-in in an `auth.json` under its data folder.
        return !!(await findFile(dataDir(account), "auth.json"));
    },
    modelsEnv: "MINIMAX_MODELS",
    defaultModels: () => ["MiniMax-M4", "MiniMax-M3.1-Flash", "MiniMax-M3", "MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
    curated: () => true,
    async turn({ model, prompt, cwd }) {
        await Bun.write(cwd + "/schema.json", schema);
        await Bun.write(cwd + "/config.yaml", Lockdown);
        await Bun.write(cwd + "/system.md", TurnRules);
        return {
            argv: ["mcode", "exec", "--input", "-", "--output-format", "json", "--output-schema", "schema.json",
                "--config", "config.yaml", "--cwd", cwd, "--max-steps", "4", "--system-prompt-file", "system.md",
                "--model", `minimax_oauth/${model}`],
            stdin: prompt,
        };
    },
    parse(stdout) {
        const result = JSON.parse(stdout);
        if (result.type !== "exec.result") throw new CliFailure("invalid_output");
        if (result.status === "timeout") throw new CliFailure("timeout");
        if (result.status !== "succeeded") throw failure(String(result.error?.message ?? result.error ?? ""));
        const u = result.usage;
        return {
            payload: JSON.parse(String(result.output)),
            usage: u && { prompt_tokens: u.inputTokens, completion_tokens: u.outputTokens },
        };
    },
    login: (account) => ({ argv: ["mcode", "login", "--no-browser", "--region", account.service ?? "global"] }),
    async logout(account) {
        const dir = dataDir(account);
        if (await exists(dir)) await removeFiles([await findFile(dir, "auth.json"), await findFile(dir, "auth-state.json")]);
    },
};
