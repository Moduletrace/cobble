import type { HarnessUsage } from "@/src/harness/types";
import type { Provider } from "../../packages/cli-provider-protocol";
import type { CliFailure } from "../response";

/** One account of one CLI, as a driver sees it. */
export type Account = {
    /** Its folder; undefined is the CLI's default login in HOME (Claude Code and Codex only). */
    dir: string | undefined;
    /** What every process for this account runs with: PATH, HOME and the CLI's own variables. */
    env: Record<string, string | undefined>;
    /** The service it signed in to, for a CLI that reaches several. */
    service?: string;
};

/** What a finished turn's output holds, before the shared envelope check. */
export type Parsed = {
    /** The reply already parsed from a schema-enforced field, */
    payload?: unknown;
    /** or the model's final text, which must hold the reply as one JSON object. */
    text?: string;
    usage?: HarnessUsage;
};

export type TurnPlan = {
    argv: string[];
    /** Sent on stdin and then closed. Undefined closes stdin at once (agy hangs on an open one). */
    stdin?: string;
};

export type LoginPlan = {
    argv: string[];
    /** Run it in a terminal: the CLI refuses, or draws menus, without one. */
    pty?: boolean;
};

export type Driver = {
    provider: Provider;
    title: string;
    binary: string;
    /** Services the admin picks from at sign-in; the first is the default. */
    services?: readonly string[];
    /** The variables that point the CLI at an account's folder. */
    env(dir: string | undefined, service?: string): Record<string, string | undefined>;
    /** Signed in and ready. Never throws: a broken login reads as signed out. */
    status(account: Account): Promise<boolean>;
    /** Env var that replaces the model list (`CLAUDE_MODELS`), and the list used without it. */
    modelsEnv: string;
    defaultModels(account: Account): string[];
    /** Context windows the driver knows without asking. */
    window?(model: string): number | undefined;
    /** Asks the CLI for the account's models; throws when it can't. */
    discover?(account: Account): Promise<{ models: string[]; windows: Record<string, number>; names?: Record<string, string> }>;
    /** A turn refuses a model the list doesn't hold (a curated catalog the CLI can't check). */
    curated(account: Account): boolean;
    /**
     * Builds one turn: writes what the CLI reads into `cwd` (a fresh private
     * folder) and returns the command. `prompt` is the whole request.
     */
    turn(input: { model: string; prompt: string; cwd: string; account: Account }): Promise<TurnPlan>;
    parse(stdout: string): Parsed;
    /** Usage the CLI writes to a file in the turn's folder instead of its output (Copilot). */
    usage?(cwd: string): Promise<HarnessUsage | undefined>;
    /** A failure the CLI only logs (opencode retries a refused call forever). */
    watch?(stderr: string): CliFailure | undefined;
    /** The answer is complete; any work the CLI keeps doing after it is stopped. */
    complete?(stdout: string): boolean;
    /** The sign-in command; undefined when the service needs none (opencode's free models). */
    login(account: Account): LoginPlan | undefined;
    /** Keys to send for what the sign-in screen shows now, at most once per step name. */
    drive?(screen: string, sent: ReadonlySet<string>): { step: string; keys: string } | undefined;
    /** The sign-in screen says it gave up (a CLI that stays open on its error). */
    loginFailed?(screen: string): boolean;
    /** A sign-in that never exits on its own (Qwen's interactive screen) is done. */
    loginDone?(account: Account): Promise<boolean>;
    logout(account: Account): Promise<void>;
};
