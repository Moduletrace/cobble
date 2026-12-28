import closeBrowserClient from "./close-browser-client";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { ComputerApi } from "@/src/functions/backend/computers/computer-fetch";
import { AppData } from "@/src/data/app-data";
import { ComputerMcpExcludedTools } from "@/src/dict/computer-dict";
import runComputerCommand from "@/src/functions/backend/computers/run-computer-command";
import ensureSshHome from "@/src/functions/backend/computers/ssh/ensure-ssh-home";
import writeComputerEnv from "@/src/functions/backend/computers/write-computer-env";
import grabComputerTarget from "@/src/functions/backend/db/computers/grab-computer-target";
import grabComputerEnvs from "@/src/functions/backend/db/envs/grab-computer-envs";
import computerNotReadyMessage from "@/src/utils/computer-not-ready-message";
import isComputerDown from "@/src/utils/computer-down";
import BotJobFatalError from "@/src/bots-queue/bot-job-fatal-error";
import { sshRunDirs, type ComputerRunDirs } from "@/src/utils/computer-work-dirs";
import type { StorageScope } from "@/src/utils/storage-access";
import redactSecrets from "@/src/utils/redact-secrets";
import maskPasswordFieldValues from "@/src/utils/mask-password-field-values";
import connectMcpServer from "../../mcp/connect-mcp-server";
import grabMcpTools from "../../mcp/grab-mcp-tools";
import type { HarnessTool } from "../../types";
import captureSecretTool from "./capture-secret-tool";
import computerBrowserHealthTool, { readBrowserHealth } from "./computer-browser-health-tool";
import computerBashTool from "./computer-bash-tool";
import computerDirsShell from "./computer-dirs-shell";
import computerEditFileTool from "./computer-edit-file-tool";
import computerReadFileTool from "./computer-read-file-tool";
import type { ComputerToolContext } from "./computer-tool-context";
import computerWriteFileTool from "./computer-write-file-tool";
import exportFileTool from "./export-file-tool";
import withBrowserOutputs from "./with-browser-outputs";
import withComputerDirs from "./with-computer-dirs";
import withWorkerBrowserFiles from "./with-worker-browser-files";
import startProcessTool, { type ProcessOwner } from "./start-process-tool";
import openSshBrowserTools from "./open-ssh-browser-tools";

type Params = {
    computer_id: number | string;
    /**
     * Screenshots are read with this bot's media reading model.
     */
    bot_id?: number | string;
    /**
     * The user the run is for: their personal envs for the bot apply.
     */
    user_id?: number | string | null;
    /**
     * The workspace the run is in: its envs apply, and its models read
     * screenshots.
     */
    workspace_id?: number | string | null;
    /**
     * The conversation the run answers in: a delete inside a folder
     * mounted from the host asks its user there.
     */
    session_id: number;
    /**
     * The run's folders on the computer (`computerRunDirs`): every tool is
     * kept inside them.
     */
    dirs: ComputerRunDirs;
    /**
     * The bot files this run may read (`grabRunScopes`): what `export_file`
     * can copy onto the computer.
     */
    scopes: StorageScope[];
    /**
     * Called with the ref of each secret the bot captures on the computer
     * (`capture_secret`), so the run's message always carries its chip.
     * Without it, or without a user, the bot can't capture secrets.
     */
    onSecretRef?: (params: { ref: string }) => void;
    /**
     * False for a run sharing the computer with the one that holds it
     * (`processBotJob`): only its shell and files, since the browser is
     * one Chrome and two runs driving it would take each other's tabs.
     * Defaults to true.
     */
    browser?: boolean;
    /**
     * What a background process started here is part of. Without it the run
     * can't start one (a hook call, which no one watches and whose payload
     * is someone else's words).
     */
    process_owner?: ProcessOwner;
    signal?: AbortSignal;
};

export type OpenComputer = {
    name: string;
    tools: HarnessTool[];
    /**
     * The connection the tools use, for what the app itself has to run on
     * the computer rather than hand to the bot: the state of the folders the
     * run worked in, at its wrap up (`worktreeSummary`).
     */
    computer: ComputerApi;
    /**
     * The envs set on the computer, for the prompt: keys and descriptions,
     * never values.
     */
    envs: { key: string; description: string }[];
    /**
     * Blanks the computer's secret values out of text, e.g. the report.
     */
    redact: (text: string) => string;
    close: () => Promise<void>;
};

/**
 * Connects to a computer and returns its tools: its shell and files (the
 * app's own `computer_*` tools, over the computer's agent) and its browser
 * (Playwright MCP on the computer, attached to its real Chrome). Its envs
 * (`grabComputerEnvs`) are written to the computer and loaded by the
 * shell; secret values are redacted from everything the tools return.
 * Every tool is kept in the run's folders (`withComputerDirs`, and the
 * shell and file tools themselves), which are created first. Screenshots
 * come back as images for the run. Call `close` when the run ends. Throws
 * when the computer can't be reached, which the queue retries, unless it's
 * down (`isComputerDown`): retrying can't bring it back, so it fails once.
 */
export default async function openComputerTools({
    computer_id,
    bot_id,
    user_id,
    workspace_id,
    session_id,
    dirs,
    scopes,
    onSecretRef,
    browser = true,
    process_owner,
    signal,
}: Params): Promise<OpenComputer> {
    const target = await grabComputerTarget({ computer_id });

    if (!target) {
        throw new Error(`Computer #${computer_id} has no container or server to connect to.`);
    }

    if (!target.ready) {
        const message = computerNotReadyMessage(target);

        throw isComputerDown({ status: target.status }) ? new BotJobFatalError(message) : new Error(message);
    }

    if (target.connection === "ssh") {
        const ssh_home = await ensureSshHome({
            computer: { ssh: target.ssh, computer_id: Number(computer_id) },
            signal,
        });

        const runDirs = sshRunDirs({
            home: ssh_home,
            bot_id: bot_id || 0,
            user_id: user_id || 0,
        });

        const envs = await grabComputerEnvs({ computer_id, bot_id, user_id, workspace_id });
        const paths = await writeComputerEnv({
            computer: target,
            envs,
            bot_id,
            run_as: null,
            signal,
        });

        const secrets: { key: string; value: string }[] = envs.filter((env) => env.secret);
        const redact = (text: string) => redactSecrets({ text, secrets });

        const context: ComputerToolContext = {
            computer: target,
            computer_id: Number(computer_id),
            dirs: runDirs,
            shell_path: paths.shell_path,
            redact,
            bot_id: Number(bot_id || 0),
            workspace_id: workspace_id ? Number(workspace_id) : null,
            session_id: Number(session_id),
        };

        const bashTool = computerBashTool(context);
        bashTool.description = `Run a shell command on this server (over SSH as ${target.ssh.username}). It starts in your home directory (${runDirs.cwd}) with your envs set. Output past ${Math.round(AppData.ComputerCommandMaxOutputChars / 1000)}k characters is cut in the middle, so filter it.`;

        const ssh_computer = { ssh: target.ssh, computer_id: Number(computer_id) };
        const ssh_browser =
            browser && target.browser_state == "ready"
                ? await openSshBrowserTools({
                      computer: ssh_computer,
                      home: ssh_home,
                      redact: (text) => redact(maskPasswordFieldValues({ text })),
                      signal,
                  })
                : null;

        if (ssh_browser?.error) {
            bashTool.description += ` This server's browser couldn't be opened for this run (${ssh_browser.error.slice(0, 300)}), so there are no browser tools: say so if the work needs one, rather than starting it yourself.`;
        }

        return {
            name: target.name,
            computer: target,
            tools: [
                bashTool,
                ...(process_owner ? [startProcessTool({ context, owner: process_owner })] : []),
                computerReadFileTool(context),
                computerWriteFileTool(context),
                computerEditFileTool(context),
                exportFileTool({ computer: target, dirs: runDirs, scopes }),
                ...(ssh_browser?.tools || []),
            ],
            envs: envs.map((env) => ({ key: env.key, description: env.description })),
            redact,
            close: async () => {
                await ssh_browser?.close();
            },
        };
    }

    const envs = await grabComputerEnvs({ computer_id, bot_id, user_id, workspace_id });
    /**
     * A worker's account is made (or checked) by the first call as it, so
     * the folders come before the env files in its home.
     */
    await runComputerCommand({
        computer: target,
        command: `${computerDirsShell({ dirs })}true`,
        timeout_ms: AppData.McpConnectTimeoutMs,
        run_as: dirs.run_as,
        signal,
    });

    const paths = await writeComputerEnv({ computer: target, envs, run_as: dirs.run_as, signal });

    /**
     * Grows as the bot captures secrets, so a value it saved is blanked
     * from everything it reads afterwards too.
     */
    const secrets: { key: string; value: string }[] = envs.filter((env) => env.secret);
    const redact = (text: string) => redactSecrets({ text, secrets });
    /**
     * A browser reads a page, and a page can hold a password Chrome filled in
     * from its own vault: a value this install never knew, so blanking the
     * envs can't catch it.
     */
    const redact_page = (text: string) => redact(maskPasswordFieldValues({ text }));

    /**
     * Connected on the first browser call, and again after the computer's
     * agent restarts Playwright MCP under the run: a session it handed out
     * stops existing, and every call fails with `Session not found` until
     * the run connects again (`mcpHarnessTool`).
     */
    const link: { client: Client | null } = { client: null };
    const connect = async () => {
        const client =
            link.client ??
            (link.client = await connectMcpServer({
                url: target.url,
                headers: { authorization: `Bearer ${target.token}` },
                signal,
            }));

        return client;
    };
    const reconnect = async () => {
        await closeBrowserClient({ client: link.client });
        link.client = null;
    };
    const context: ComputerToolContext = {
        computer: target,
        computer_id: Number(computer_id),
        dirs,
        shell_path: paths.shell_path,
        redact,
        bot_id: Number(bot_id || 0),
        workspace_id: workspace_id ? Number(workspace_id) : null,
        session_id: Number(session_id),
    };

    try {
        const browser_tools = browser
            ? await grabMcpTools({
                  client: connect,
                  reconnect,
                  exclude: ComputerMcpExcludedTools,
                  redact: redact_page,
                  image_focus: "This is a screenshot of a web page. Describe the page layout, text, buttons and form fields, and any errors or popups.",
              }).catch(async error => {
                  // Keep shell and diagnostics available during a confirmed outage.
                  // Other discovery failures still go through the queue's retry path.
                  if (signal?.aborted) throw error;
                  const status = await readBrowserHealth(target, signal).catch(() => null);
                  if (!status || (status.browser && status.mcp)) throw error;
                  await reconnect();
                  return [];
              })
            : [];

        return {
            name: target.name,
            computer: target,
            tools: [
                computerBashTool(context),
                ...(process_owner ? [startProcessTool({ context, owner: process_owner })] : []),
                computerReadFileTool(context),
                computerWriteFileTool(context),
                computerEditFileTool(context),
                exportFileTool({ computer: target, dirs, scopes }),
                ...(browser ? [computerBrowserHealthTool(target)] : []),
                ...browser_tools.map((tool) =>
                    withBrowserOutputs({
                        tool: withComputerDirs({ tool: withWorkerBrowserFiles({ tool, computer: target, dirs }), dirs }),
                        computer: target,
                        dirs,
                    }),
                ),
                ...(user_id && bot_id && onSecretRef
                    ? [
                          captureSecretTool({
                              computer: target,
                              shell_path: paths.shell_path,
                              dirs,
                              user_id,
                              bot_id,
                              onCapture: ({ key, value, ref }) => {
                                  secrets.push({ key, value });
                                  onSecretRef({ ref });
                              },
                          }),
                      ]
                    : []),
            ],
            envs: envs.map((env) => ({ key: env.key, description: env.description })),
            redact,
            close: async () => {
                await closeBrowserClient({ client: link.client });
            },
        };
    } catch (error) {
        await closeBrowserClient({ client: link.client });
        throw error;
    }
}
