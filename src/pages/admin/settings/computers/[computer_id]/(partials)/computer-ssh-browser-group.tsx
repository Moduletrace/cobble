import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { AppData } from "@/src/data/app-data";
import type { SshBrowserState } from "@/src/dict/computer-dict";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ComputerWithStatus } from "@/src/types";
import type { SshBrowserProbe } from "@/src/utils/parse-ssh-browser-probe";
import relativeTime from "@/src/utils/relative-time";
import SettingsCommandNote from "../../../(partials)/settings-command-note";
import SettingsGroup from "../../../(partials)/settings-group";
import SettingsStatus from "../../../(partials)/settings-status";
import ComputerSshBrowserPicker from "./computer-ssh-browser-picker";

type Props = {
    computer: ComputerWithStatus;
    onUpdated: (computer: ComputerWithStatus) => void;
};

type Status = { error?: boolean; success?: boolean; msg?: string };

type Action = "probe" | "setup" | "check" | "remove";

const StateLines: Record<SshBrowserState, string> = {
    none: "No browser yet. Cobble uses a browser already installed on the server and runs it on a virtual screen of its own, so you can watch it and sign in while bots work in it.",
    installing: "Setting the browser up: Node.js if needed and Playwright MCP, then starting it. This can take a few minutes.",
    needs_root: "The server is missing something only root can install.",
    ready: "Bots that reach this server browse with it, and anyone who reaches it sees it live in the computer's Browser tab, to sign in or take over.",
    failed: "Setting the browser up failed.",
};

/**
 * An SSH server's browser: look for the browsers installed there (and the
 * virtual screen they run on), pick one and set it up (the install runs on
 * the server as its user, `setup-ssh-browser`, its progress pushed live),
 * run the one root command it may need and check again, change the
 * browser, or remove it.
 */
export default function ComputerSshBrowserGroup({ computer, onUpdated }: Props) {
    const [busy, setBusy] = useState<Action>();
    const [status, setStatus] = useState<Status>();
    const [probe, setProbe] = useState<SshBrowserProbe>();
    const [picked, setPicked] = useState("");
    const state = (computer.ssh_browser_state || "none") as SshBrowserState;
    const name = computer.name || "this server";
    const installing = state == "installing";
    const checked_at = Number(computer.ssh_browser_checked_at) || 0;
    const current = computer.ssh_browser_binary || null;

    const lookForBrowsers = async () => {
        setBusy("probe");
        setStatus(undefined);

        const res = await postAdminApi<SshBrowserProbe>({
            path: "computers/probe-ssh-browser",
            body: { computer_id: computer.id },
        });

        setBusy(undefined);

        if (!res.success || !res.singleRes) {
            setProbe(undefined);
            setStatus({ error: true, msg: res.msg || "Couldn't look for browsers on the server." });
            return;
        }

        const found = res.singleRes;

        setProbe(found);
        setPicked(found.browsers.find((browser) => browser.path == current)?.path || found.browsers[0]?.path || "");
    };

    const run = async (action: Exclude<Action, "probe">) => {
        if (
            action == "remove" &&
            !window.confirm(
                `Remove the browser from ${name}? Its folder on the server (~/${AppData.SshBrowserDir}), logins included, is deleted. The browser itself stays installed.`,
            )
        )
            return;

        setBusy(action);
        setStatus(undefined);

        const res = await postAdminApi<{ state: SshBrowserState; message: string; root_command: string | null }>({
            path: `computers/${action}-ssh-browser`,
            body: action == "setup" ? { computer_id: computer.id, binary: picked } : { computer_id: computer.id },
        });

        setBusy(undefined);

        if (!res.success) {
            setStatus({ error: true, msg: res.msg || "That didn't work." });
            return;
        }

        if (action == "setup") {
            setProbe(undefined);
            onUpdated({
                ...computer,
                ssh_browser_state: "installing",
                ssh_browser_binary: picked,
                ssh_browser_checked_at: Date.now(),
            });
        }

        setStatus({ success: true, msg: res.msg || "Done." });
    };

    const probe_root = probe?.report?.state == "needs_root" ? probe.report.root_command : null;
    const root_command = probe_root || (state == "needs_root" ? computer.ssh_browser_root_command : null);
    const show_log = !probe && (state == "failed" || state == "needs_root");
    const can_pick = Boolean(probe && !probe_root && probe.browsers.length);

    return (
        <SettingsGroup
            id="browser"
            title="Browser"
            description="One of the server's installed browsers, run on a virtual screen over the SSH connection: bots drive it, and you see and use it in the computer's view. No docker needed."
        >
            <Stack className="w-full gap-1! items-start">
                <Span className="text-sm leading-5 text-ink">{StateLines[state]}</Span>
                {current && state != "none" ? (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">{`Browser: ${current}`}</Span>
                ) : null}
                {checked_at && !installing ? (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">
                        Last checked {relativeTime({ at: checked_at })}.
                    </Span>
                ) : null}
            </Stack>
            {root_command ? (
                <SettingsCommandNote
                    intro={`On ${computer.ssh_host || "the server"}, run this as root (or with sudo), then look again:`}
                    command={root_command}
                />
            ) : null}
            {show_log && computer.ssh_browser_log ? (
                <Span className="w-full max-h-64 overflow-auto rounded-default-sm border border-solid border-hairline bg-sunken px-2 py-1.5 font-mono text-[12px] leading-4 text-ink-secondary whitespace-pre-wrap break-all">
                    {computer.ssh_browser_log}
                </Span>
            ) : null}
            {can_pick && probe ? (
                <ComputerSshBrowserPicker
                    browsers={probe.browsers}
                    picked={picked}
                    current={current}
                    busy={busy == "setup"}
                    onPick={setPicked}
                    onSetUp={() => run("setup")}
                />
            ) : null}
            <Row className="w-full gap-2! flex-wrap items-center">
                {installing ? (
                    <Button title="Setting the browser up" type="button" size="small" loading disabled>
                        Installing
                    </Button>
                ) : (
                    <Button
                        title={`Look for browsers on ${name}`}
                        type="button"
                        size="small"
                        variant={state == "ready" || can_pick ? "outlined" : "normal"}
                        color={state == "ready" || can_pick ? "gray" : undefined}
                        loading={busy == "probe"}
                        disabled={Boolean(busy)}
                        onClick={lookForBrowsers}
                    >
                        {probe ? "Look again" : state == "ready" ? "Change browser" : "Look for browsers"}
                    </Button>
                )}
                {state == "ready" || state == "failed" ? (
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
                        Check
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
            </Row>
            {probe && !probe_root && !probe.browsers.length ? (
                <Span className="text-[13px] leading-[18px] text-ink-secondary">No browsers found on the server.</Span>
            ) : null}
            <SettingsStatus status={status} />
        </SettingsGroup>
    );
}
