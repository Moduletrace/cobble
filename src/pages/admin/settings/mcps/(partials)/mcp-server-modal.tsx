import { useEffect, useState } from "react";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import Select from "@moduletrace/twui/form/Select";
import CodeEditor from "@/src/components/general/code-editor";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { McpTransports, type McpTransport } from "@/src/dict/mcp-dict";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { EnvKeyOption, McpServersOverviewPayload, McpServerTestPayload, PublicMcpServer } from "@/src/types";
import SettingsStatus from "../../(partials)/settings-status";
import parseTemplateLines, { templateLines } from "@/src/utils/parse-template-lines";
import parseMcpHeaders, { composeMcpHeaders, envTemplate } from "@/src/utils/mcp-headers";
import type { ExtensionPaste } from "@/src/utils/read-extension-paste";
import McpAuthFields from "../../(partials)/mcp-auth-fields";
import NewEnvModal from "../../(partials)/envs/new-env-modal";
import PasteExtensionModal from "../../(partials)/paste-extension-modal";
import listGeneralEnvs from "../../(functions)/list-general-envs";
import openSignInTab from "../(functions)/open-sign-in-tab";
import McpOauthSignIn from "./mcp-oauth-sign-in";
import McpToolToggle from "./mcp-tool-toggle";

/**
 * Which value a new env is for: the authorization token or one added
 * header's value.
 */
type EnvTarget = { kind: "auth" } | { kind: "additional"; index: number };

type Props = {
    /**
     * Edits this server; adds one when not given.
     */
    server?: PublicMcpServer;
    busy?: boolean;
    /**
     * Runs a stdio server's setup again.
     */
    onReinstall?: () => void;
    onSaved: (overview: McpServersOverviewPayload, msg: string) => void;
    onCancel: () => void;
};

/**
 * Adds or edits an MCP server (super admins): a remote one by URL and how
 * it authorizes (a bearer token, a header's own, or any other header, each
 * typed in or pointed at an env), or a stdio one by the command that
 * starts it on this server, the setup that installs what it needs, and the
 * env it gets. Test connection checks the form as it is, saved or not, and
 * lists its tools, so they can be left out before saving; saving connects
 * again.
 */
export default function McpServerModal({ server, busy, onReinstall, onSaved, onCancel }: Props) {
    const [name, setName] = useState(server?.name || "");
    const [description, setDescription] = useState(server?.description || "");
    const [transport, setTransport] = useState<McpTransport>(server?.transport || "remote");
    const [url, setUrl] = useState(server?.url || "");
    const [header_fields, setHeaderFields] = useState(() =>
        parseMcpHeaders({
            headers: server?.headers,
            scheme: server?.auth_scheme,
            header_name: server?.auth_header,
        }),
    );
    const [envs, setEnvs] = useState<EnvKeyOption[]>([]);
    const [new_env_for, setNewEnvFor] = useState<EnvTarget>();
    const [command, setCommand] = useState(server?.command || "");
    const [setup_command, setSetupCommand] = useState(server?.setup_command || "");
    const [env, setEnv] = useState(templateLines({ map: server?.env, separator: "=" }));
    const [excluded, setExcluded] = useState(server?.excluded_tools || []);
    const [enabled, setEnabled] = useState(server?.enabled ?? true);
    const [all_bots, setAllBots] = useState(server?.access.all_bots ?? false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();
    const [tools, setTools] = useState(server?.tools || []);
    const [testing, setTesting] = useState(false);
    const [test, setTest] = useState<{ ok: boolean; msg: string; error?: string }>();
    /**
     * Remounts the form after a paste: a code field reads its text only
     * when it is created.
     */
    const [form_version, setFormVersion] = useState(0);
    /**
     * The JSON paste: its own modal, over this form.
     */
    const [paste_open, setPasteOpen] = useState(false);
    /**
     * What a pasted export brought along, under the form.
     */
    const [notice, setNotice] = useState<string>();

    const id = `mcp-${server?.id || "new"}`;

    useEffect(() => {
        listGeneralEnvs()
            .then((res) => {
                if (res.success && res.singleRes) setEnvs(res.singleRes);
            })
            .catch(() => {});
    }, []);

    /**
     * Points the field that asked at the env just saved.
     */
    const pickNewEnv = (list: EnvKeyOption[], key: string) => {
        const target = new_env_for;

        setEnvs(list);
        setNewEnvFor(undefined);

        if (!target) return;

        if (target.kind == "auth") {
            setHeaderFields((prev) => ({ ...prev, auth: { ...prev.auth, secret: envTemplate(key) } }));
            return;
        }

        setHeaderFields((prev) => ({
            ...prev,
            additional: prev.additional.map((line, index) =>
                index == target.index ? { ...line, value: envTemplate(key) } : line,
            ),
        }));
    };

    const body = () => ({
        mcp_server_id: server?.id,
        name,
        description,
        transport,
        url,
        headers: composeMcpHeaders(header_fields),
        auth_scheme: header_fields.auth.scheme,
        auth_header: header_fields.auth.scheme == "header" ? header_fields.auth.name.trim() : "",
        command,
        setup_command,
        env: parseTemplateLines({ text: env, separator: "=" }),
        excluded_tools: excluded,
        enabled,
        all_bots,
    });

    /**
     * Fills the form from JSON another install exported.
     */
    const fill = ({ paste, notice }: { paste: ExtensionPaste; notice: string }) => {
        if (paste.kind != "mcp") return;

        const config = paste.config;

        setName(config.name);
        setDescription(config.description);
        setTransport(config.transport);
        setUrl(config.url);
        setHeaderFields(
            parseMcpHeaders({
                headers: config.headers,
                scheme: config.auth_scheme,
                header_name: config.auth_header,
            }),
        );
        setCommand(config.command);
        setSetupCommand(config.setup_command);
        setEnv(templateLines({ map: config.env, separator: "=" }));
        setExcluded(config.excluded_tools);
        setEnabled(config.enabled);
        setAllBots(config.all_bots);
        setTools([]);
        setTest(undefined);
        setError(undefined);
        setNotice(notice);
        setFormVersion((prev) => prev + 1);
    };

    /**
     * Connects as the form is now, saved or not, and shows its tools.
     */
    const runTest = async () => {
        if (testing) return;

        setTesting(true);
        setTest(undefined);

        const res = await postAdminApi<McpServerTestPayload>({ path: "mcps/test-mcp", body: body() });

        setTesting(false);

        if (!res.success || !res.singleRes) {
            setTest({ ok: false, msg: res.msg || "Couldn't test it." });
            return;
        }

        if (res.singleRes.ok) setTools(res.singleRes.tools);

        setTest({ ok: res.singleRes.ok, msg: res.msg || "", error: res.singleRes.error });
    };

    const submit = async () => {
        if (loading) return;
        if (!window.confirm(server ? `Save ${server.name}?` : `Add ${name || "this MCP server"}?`)) return;

        setLoading(true);
        setError(undefined);

        // An OAuth server signs in as part of saving, in a tab of its own.
        const tab = transport == "remote" && header_fields.auth.scheme == "oauth" ? openSignInTab() : undefined;
        const res = await postAdminApi<McpServersOverviewPayload>({
            path: "mcps/save-mcp",
            body: body(),
        });

        setLoading(false);

        if (!res.success || !res.singleRes) {
            tab?.close();
            setError(res.msg || "Couldn't save the MCP server.");
            return;
        }

        if (res.singleRes.oauth_authorization_url) tab?.go(res.singleRes.oauth_authorization_url);
        else tab?.close();

        onSaved(res.singleRes, res.msg || "Saved.");
    };

    return (
        <AddModalShell
            open
            setOpen={(next) => !next && onCancel()}
            title={server ? `Edit ${server.name}` : "Add an MCP server"}
            description={"Bots get its tools once it's attached to them. Saving connects and lists them."}
        >
            <Form key={form_version} className="w-full gap-4! items-stretch pt-4" onSubmit={submit}>
                <Input
                    id={`${id}-name`}
                    title="Name"
                    label="Name"
                    showLabel
                    placeholder="GitHub"
                    defaultValue={name}
                    autoComplete="off"
                    onChange={(e) => setName(e.target.value)}
                />
                <Input
                    id={`${id}-description`}
                    title="Description"
                    label="Description"
                    showLabel
                    placeholder="Issues and pull requests in the company's repositories"
                    defaultValue={description}
                    onChange={(e) => setDescription(e.target.value)}
                />
                <Select
                    id={`${id}-transport`}
                    title="How to reach it"
                    label="How to reach it"
                    showLabel
                    options={McpTransports.map((t) => ({ value: t.value, title: t.title, default: t.value == transport }))}
                    changeHandler={(value) => setTransport(String(value) as McpTransport)}
                />
                {transport == "remote" ? (
                    <>
                        <Input
                            id={`${id}-url`}
                            title="URL"
                            label="URL"
                            showLabel
                            placeholder="https://mcp.example.com/mcp"
                            defaultValue={url}
                            autoComplete="off"
                            info="Streamable HTTP, or SSE for older servers."
                            onChange={(e) => setUrl(e.target.value)}
                        />
                        <McpAuthFields
                            id={id}
                            auth={header_fields.auth}
                            additional={header_fields.additional}
                            onChange={setHeaderFields}
                            envs={envs}
                            onNewEnv={(at: "auth" | number) =>
                                setNewEnvFor(at == "auth" ? { kind: "auth" } : { kind: "additional", index: at })
                            }
                            info="Put secrets in Settings, under Environment, and point a value at one. It's filled in when a bot connects, so it never sits here."
                            oauth={
                                <McpOauthSignIn
                                    server={server}
                                    changed={url != server?.url || header_fields.auth.scheme != server?.auth_scheme}
                                    disabled={loading || testing || busy}
                                    onSignedOut={onSaved}
                                />
                            }
                        />
                    </>
                ) : (
                    <>
                        <CodeEditor
                            title="Command"
                            mode="sh"
                            className="h-24"
                            placeholder="bunx -y @modelcontextprotocol/server-github"
                            content={command}
                            info="Runs on this server with its shell, in the server's own folder, as the app's user. Only add commands you trust."
                            onChange={setCommand}
                        />
                        <CodeEditor
                            title="Setup command"
                            mode="sh"
                            className="h-32"
                            placeholder="bun add @modelcontextprotocol/server-github"
                            content={setup_command}
                            info="Installs what the command needs, in the same folder (kept across updates). Runs before the first start and whenever it changes. Prefer installs into the folder: system packages go when the app is updated."
                            onChange={setSetupCommand}
                        />
                        <CodeEditor
                            mode="properties"
                            className="h-24"
                            title="Env"
                            placeholder={"GITHUB_PERSONAL_ACCESS_TOKEN={{env.GITHUB_TOKEN}}"}
                            content={env}
                            info="One KEY=value per line: the only envs it gets, besides PATH and HOME."
                            onChange={(value) => setEnv(value)}
                        />
                    </>
                )}
                <Row className="gap-2! items-center">
                    <Button
                        title="Connect as the form is now, without saving"
                        type="button"
                        variant="outlined"
                        color="gray"
                        size="small"
                        loading={testing}
                        disabled={testing || loading || busy}
                        onClick={runTest}
                    >
                        Test connection
                    </Button>
                    {transport == "stdio" && server?.id && onReinstall ? (
                        <Button
                            title="Run the setup command again"
                            type="button"
                            variant="ghost"
                            color="gray"
                            size="small"
                            disabled={testing || loading || busy}
                            onClick={onReinstall}
                        >
                            Reinstall
                        </Button>
                    ) : null}
                </Row>
                {test ? (
                    <SettingsStatus status={test.ok ? { success: true, msg: test.msg } : { error: true, msg: test.msg }} />
                ) : null}
                {test?.error || (!test && server?.status == "error" && server.last_error) ? (
                    <Span className="text-[13px] leading-[18px] text-ink whitespace-pre-wrap break-words">
                        {test?.error || server?.last_error}
                    </Span>
                ) : null}
                {tools.length ? (
                    <Stack className="gap-2! items-stretch">
                        <Span className="text-[13px] font-bold leading-5 text-ink">Tools bots get</Span>
                        {tools.map((tool) => (
                            <McpToolToggle
                                key={tool.name}
                                tool={tool}
                                on={!excluded.includes(tool.name)}
                                onChange={(on) =>
                                    setExcluded((prev) =>
                                        on ? prev.filter((name) => name != tool.name) : [...prev, tool.name],
                                    )
                                }
                            />
                        ))}
                    </Stack>
                ) : null}
                <Checkbox title="On" label="On: bots get its tools" checked={enabled} changeHandler={setEnabled} />
                <Checkbox
                    title="Every bot"
                    label="Every bot by default: every bot now and every new one, the coordinator included. Each can still drop it."
                    checked={all_bots}
                    changeHandler={setAllBots}
                />
                <AddFormActions
                    submit_label={server ? "Save and connect" : "Add and connect"}
                    loading={loading}
                    error={error}
                    notice={notice}
                    onCancel={onCancel}
                    action={!server ? { label: "Paste JSON", onClick: () => setPasteOpen(true) } : undefined}
                />
            </Form>
            {!server && paste_open ? (
                <PasteExtensionModal kind="mcp" onFill={fill} onCancel={() => setPasteOpen(false)} />
            ) : null}
            {new_env_for ? <NewEnvModal onSaved={pickNewEnv} onCancel={() => setNewEnvFor(undefined)} /> : null}
        </AddModalShell>
    );
}
