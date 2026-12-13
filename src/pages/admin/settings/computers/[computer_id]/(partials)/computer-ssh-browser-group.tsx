import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import CodeEditor from "@/src/components/general/code-editor";
import { AppData } from "@/src/data/app-data";
import sshBrowserScript from "@/src/data/ssh-browser-script";
import type { SshBrowserState } from "@/src/dict/computer-dict";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ComputerWithStatus } from "@/src/types";
import relativeTime from "@/src/utils/relative-time";
import SettingsCommandNote from "../../../(partials)/settings-command-note";
import SettingsGroup from "../../../(partials)/settings-group";
import SettingsStatus from "../../../(partials)/settings-status";

type Props = {
    computer: ComputerWithStatus;
    onUpdated: (computer: ComputerWithStatus) => void;
};

type Status = { error?: boolean; success?: boolean; msg?: string };

type Action = "setup" | "check" | "remove";

const StateLines: Record<SshBrowserState, string> = {
    none: "No browser yet. Setting it up installs headless Chromium and Playwright MCP in the user's home, without root unless system libraries are missing.",
    installing: "Setting the browser up: downloading Node.js if needed, Playwright MCP and Chromium. This takes a few minutes.",
    needs_root: "Chromium is installed but needs system libraries only root can install.",
    ready: "Bots that reach this server can browse with it. It runs headless, so there is no screen to watch or take over.",
    failed: "Setting the browser up failed.",
};

/**
 * An SSH server's headless browser: set it up from here (the install runs
 * on the server as its user, `setup-ssh-browser`), see where it stands
 * (pushed live while it installs), run the one root command it may need
 * and check again, or remove it. The install script is shown too, for a
 * user who would rather run it there themselves.
 */
export default function ComputerSshBrowserGroup({ computer, onUpdated }: Props) {
    const [busy, setBusy] = useState<Action>();
    const [status, setStatus] = useState<Status>();
    const [script_open, setScriptOpen] = useState(false);
    const state = (computer.ssh_browser_state || "none") as SshBrowserState;
    const name = computer.name || "this server";
    const installing = state == "installing";
    const checked_at = Number(computer.ssh_browser_checked_at) || 0;

    const run = async (action: Action) => {
        if (
            action == "remove" &&
            !window.confirm(
                `Remove the browser from ${name}? Its folder on the server (~/${AppData.SshBrowserDir}), logins included, is deleted.`,
            )
        )
            return;

        setBusy(action);
        setStatus(undefined);

        const res = await postAdminApi<{ state: SshBrowserState; message: string; root_command: string | null }>({
            path: `computers/${action}-ssh-browser`,
            body: { computer_id: computer.id },
        });

        setBusy(undefined);

        if (!res.success) {
            setStatus({ error: true, msg: res.msg || "That didn't work." });
            return;
        }

        if (action == "setup") onUpdated({ ...computer, ssh_browser_state: "installing", ssh_browser_checked_at: Date.now() });

        setStatus({ success: true, msg: res.msg || "Done." });
    };

    const command_intro = `On ${computer.ssh_host || "the server"}, run this as root (or with sudo), then check again:`;
    const show_log = state == "failed" || state == "needs_root";

    return (
        <SettingsGroup
            id="browser"
            title="Browser"
            description="A headless Chromium on the server for bots, reached over the SSH connection. No docker needed."
        >
            <Stack className="w-full gap-1! items-start">
                <Span className="text-sm leading-5 text-ink">{StateLines[state]}</Span>
                {checked_at && !installing ? (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">
                        Last checked {relativeTime({ at: checked_at })}.
                    </Span>
                ) : null}
            </Stack>
            {state == "needs_root" && computer.ssh_browser_root_command ? (
                <SettingsCommandNote intro={command_intro} command={computer.ssh_browser_root_command} />
            ) : null}
            {show_log && computer.ssh_browser_log ? (
                <Span className="w-full max-h-64 overflow-auto rounded-default-sm border border-solid border-hairline bg-sunken px-2 py-1.5 font-mono text-[12px] leading-4 text-ink-secondary whitespace-pre-wrap break-all">
                    {computer.ssh_browser_log}
                </Span>
            ) : null}
            <Row className="w-full gap-2! flex-wrap items-center">
                {state == "none" || state == "failed" ? (
                    <Button
                        title={`Set up a browser on ${name}`}
                        type="button"
                        size="small"
                        loading={busy == "setup"}
                        disabled={Boolean(busy)}
                        onClick={() => run("setup")}
                    >
                        {state == "failed" ? "Try again" : "Set up browser"}
                    </Button>
                ) : null}
                {installing ? (
                    <Button title="Setting the browser up" type="button" size="small" loading disabled>
                        Installing
                    </Button>
                ) : null}
                {state != "installing" ? (
                    <Button
                        title={`Check the browser on ${name}`}
                        type="button"
                        variant="outlined"
                        color="gray"
                        size="small"
                        loading={busy == "check"}
                        disabled={Boolean(busy)}
                        onClick={() => run("check")}
                    >
                        {state == "needs_root" ? "Check again" : "Check"}
                    </Button>
                ) : null}
                {state == "ready" || state == "needs_root" || state == "failed" ? (
                    <Button
                        title={`Remove the browser from ${name}`}
                        type="button"
                        variant="outlined"
                        color="gray"
                        size="small"
                        loading={busy == "remove"}
                        disabled={Boolean(busy)}
                        onClick={() => run("remove")}
                    >
                        Remove browser
                    </Button>
                ) : null}
                <Button
                    title={script_open ? "Hide the install script" : "Show the install script"}
                    type="button"
                    variant="ghost"
                    color="gray"
                    size="small"
                    onClick={() => setScriptOpen((open) => !open)}
                >
                    {script_open ? "Hide the script" : "Run it yourself"}
                </Button>
            </Row>
            <SettingsStatus status={status} />
            {script_open ? (
                <CodeEditor
                    title="Install script"
                    info={`Run it on the server as ${computer.ssh_user || "the SSH user"} with bash, then press Check. It prints what it did and ends with the state it reached.`}
                    content={sshBrowserScript({ mode: "install" })}
                    mode="sh"
                    readOnly
                    className="h-96"
                    onChange={() => {}}
                />
            ) : null}
        </SettingsGroup>
    );
}
