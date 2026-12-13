import type { Provider } from "../../packages/cli-provider-protocol";
import { antigravity } from "./antigravity";
import { claudeCode } from "./claude-code";
import { codex } from "./codex";
import { copilot } from "./copilot";
import { minimaxCode } from "./minimax-code";
import { opencode } from "./opencode";
import { pi } from "./pi";
import { qwenCode } from "./qwen-code";
import type { Driver } from "./types";

/** One driver per CLI the companion runs. */
export const drivers: Record<Provider, Driver> = {
    "claude-code": claudeCode, codex, opencode, pi, "qwen-code": qwenCode, "minimax-code": minimaxCode, antigravity, copilot,
};
