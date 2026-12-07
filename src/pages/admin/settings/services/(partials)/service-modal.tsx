import { useState } from "react";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import Select from "@moduletrace/twui/form/Select";
import Textarea from "@moduletrace/twui/form/Textarea";
import Row from "@moduletrace/twui/layout/Row";
import FormSection from "@/src/components/general/form-section";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import { ServiceHealthChecks, ServiceRestartPolicies, type ServiceHealthCheck, type ServiceRestartPolicy } from "@/src/dict/service-dict";
import type { ComputerWithStatus, ServiceView, WorkspaceWithActivity } from "@/src/types";

type Props = {
    /** Edits this one; adds one when not given. */
    service?: ServiceView;
    computers: ComputerWithStatus[];
    workspaces: WorkspaceWithActivity[];
    bots: { id: number; name: string; kind: string | null }[];
    /** The super admin may run one as the computer's main user. */
    is_super: boolean;
    /** A new one starts on this computer. */
    computer_id?: number;
    onSaved: (msg: string) => void;
    onCancel: () => void;
};

/**
 * Makes or changes a service: where it runs and as whom, what it runs,
 * how its health is checked and when it is started again.
 */
export default function ServiceModal({ service, computers, workspaces, bots, is_super, computer_id, onSaved, onCancel }: Props) {
    const [name, setName] = useState(service?.name || "");
    const [description, setDescription] = useState(service?.description || "");
    const [computer, setComputer] = useState(String(service?.computer_id || computer_id || computers[0]?.id || ""));
    const [bot, setBot] = useState(service ? String(service.bot_id || "") : String(bots.find((b) => b.kind != "coordinator")?.id || ""));
    const [workspace, setWorkspace] = useState(String(service?.workspace_id || ""));
    const [command, setCommand] = useState(service?.command || "");
    const [dir, setDir] = useState(service?.dir || "");
    const [port, setPort] = useState(service?.port ? String(service.port) : "");
    const [health, setHealth] = useState<ServiceHealthCheck>(service?.health_check || "none");
    const [target, setTarget] = useState(service?.health_target || "");
    const [timeout, setTimeoutSeconds] = useState(String(service?.health_timeout_seconds || 5));
    const [failures, setFailures] = useState(String(service?.health_failures || 3));
    const [policy, setPolicy] = useState<ServiceRestartPolicy>(service?.restart_policy || "always");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const id = `service-${service?.id || "new"}`;
    const main_user = !bot;
    const bot_options = [
        ...(is_super ? [{ value: "", title: "The computer's main user (sudo)" }] : []),
        ...bots
            .filter((item) => is_super || item.kind != "coordinator")
            .map((item) => ({
                value: String(item.id),
                title: item.kind == "coordinator" ? `${item.name} (main user, its folder)` : `${item.name}'s own account`,
            })),
    ];

    const target_help: Record<ServiceHealthCheck, string> = {
        none: "Running counts as healthy.",
        http: "A path on 127.0.0.1:<port> (e.g. /health) or a full URL. 2xx and 3xx pass.",
        tcp: "The port to connect to; empty uses the service's port.",
        command: "A shell command run in its folder; exit 0 passes.",
    };

    const submit = async () => {
        if (loading) return;

        if (!window.confirm(service ? `Save ${service.name}? It restarts if what it runs changed.` : `Add ${name || "this service"} and start it?`)) {
            return;
        }

        setLoading(true);
        setError(undefined);

        const res = await postAdminApi({
            path: "services/save-service",
            body: {
                service_id: service?.id,
                name,
                description,
                computer_id: Number(computer),
                bot_id: bot ? Number(bot) : null,
                workspace_id: bot && workspace ? Number(workspace) : null,
                command,
                dir,
                port: port ? Number(port) : null,
                health_check: health,
                health_target: target,
                health_timeout_seconds: Number(timeout) || 5,
                health_failures: Number(failures) || 3,
                restart_policy: policy,
                enabled: service ? service.enabled : true,
            },
        });

        setLoading(false);

        if (!res.success) {
            setError(res.msg || "Couldn't save it.");
            return;
        }

        onSaved(res.msg || "Saved.");
    };

    return (
        <AddModalShell
            open
            wide
            setOpen={(next) => !next && onCancel()}
            title={service ? `Edit ${service.name}` : "Add a service"}
            description="A process Cobble keeps running on a computer, checked every minute and started again when it fails."
        >
            <Form className="w-full gap-6! items-stretch pt-5" onSubmit={submit}>
                <FormSection first title="Name" description="What it's called here. Bots read the description when they list services.">
                    <Input id={`${id}-name`} title="Name" label="Name" showLabel placeholder="API server" defaultValue={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
                    <Input
                        id={`${id}-description`}
                        title="Description"
                        label="Description (optional)"
                        showLabel
                        placeholder="What it is for"
                        defaultValue={description}
                        autoComplete="off"
                        onChange={(e) => setDescription(e.target.value)}
                    />
                </FormSection>

                <FormSection
                    title="Where it runs"
                    description={
                        main_user
                            ? "The computer it runs on, as the computer's main user, with sudo. Only the super admin manages such a service."
                            : "The computer it runs on, and the bot whose own account runs it, inside that bot's folder. That bot can restart and stop it."
                    }
                >
                    <Row className="w-full gap-3! flex-nowrap items-start">
                        <Select
                            id={`${id}-computer`}
                            title="Computer"
                            label="Computer"
                            showLabel
                            value={computer}
                            options={computers.map((item) => ({ value: String(item.id), title: item.name || `Computer ${item.id}` }))}
                            changeHandler={(value) => setComputer(String(value))}
                        />
                        <Select
                            id={`${id}-bot`}
                            title="Runs as"
                            label="Runs as"
                            showLabel
                            value={bot}
                            options={bot_options}
                            changeHandler={(value) => setBot(String(value))}
                        />
                    </Row>
                    {!main_user ? (
                        <Select
                            id={`${id}-workspace`}
                            title="Place"
                            label="Place"
                            showLabel
                            value={workspace}
                            options={[
                                { value: "", title: "The bot's own (no workspace)" },
                                ...workspaces.map((item) => ({ value: String(item.id), title: item.name || `Workspace ${item.id}` })),
                            ]}
                            changeHandler={(value) => setWorkspace(String(value))}
                        />
                    ) : null}
                </FormSection>

                <FormSection title="What it runs" description="The command, the folder it starts in, and the port it listens on, if any.">
                    <Textarea
                        id={`${id}-command`}
                        title="Command"
                        label="Command"
                        showLabel
                        rows={3}
                        placeholder="python3 -m http.server 8000"
                        defaultValue={command}
                        info="Run with bash -lc. It must stay in the foreground: no & at the end, no nohup."
                        className="font-mono"
                        onChange={(e) => setCommand(e.target.value)}
                    />
                    <Row className="w-full gap-3! flex-nowrap items-start">
                        <Input
                            id={`${id}-dir`}
                            title="Folder"
                            label="Folder (optional)"
                            showLabel
                            placeholder={main_user ? "/opt/app" : "api"}
                            defaultValue={dir}
                            autoComplete="off"
                            info={main_user ? "Absolute, or from the computer's workspace." : "Inside the bot's folder: tried in the user's own folder first."}
                            onChange={(e) => setDir(e.target.value)}
                        />
                        <Input
                            id={`${id}-port`}
                            title="Port"
                            label="Port (optional)"
                            showLabel
                            placeholder="8000"
                            defaultValue={port}
                            autoComplete="off"
                            info="Containers on Cobble's network reach it at the computer's hostname and this port."
                            onChange={(e) => setPort(e.target.value)}
                        />
                    </Row>
                </FormSection>

                <FormSection
                    title="Health and restarts"
                    description="How Cobble tells it is healthy (checked every minute), and when it starts it again. After crashes in a row it waits longer each time."
                >
                    <Row className="w-full gap-3! flex-nowrap items-start">
                        <Select
                            id={`${id}-health`}
                            title="Health check"
                            label="Health check"
                            showLabel
                            value={health}
                            options={ServiceHealthChecks.map((check) => ({ value: check.value, title: check.title }))}
                            changeHandler={(value) => setHealth(value as ServiceHealthCheck)}
                        />
                        <Select
                            id={`${id}-policy`}
                            title="Restart"
                            label="Restart"
                            showLabel
                            value={policy}
                            options={ServiceRestartPolicies.map((item) => ({ value: item.value, title: item.title }))}
                            changeHandler={(value) => setPolicy(value as ServiceRestartPolicy)}
                        />
                    </Row>
                    {health != "none" ? (
                        <>
                            <Input
                                id={`${id}-target`}
                                title="What to check"
                                label="What to check"
                                showLabel
                                defaultValue={target}
                                autoComplete="off"
                                info={target_help[health]}
                                onChange={(e) => setTarget(e.target.value)}
                            />
                            <Row className="w-full gap-3! flex-nowrap items-start">
                                <Input
                                    id={`${id}-timeout`}
                                    title="Timeout (seconds)"
                                    label="Timeout (seconds)"
                                    showLabel
                                    defaultValue={timeout}
                                    autoComplete="off"
                                    onChange={(e) => setTimeoutSeconds(e.target.value)}
                                />
                                <Input
                                    id={`${id}-failures`}
                                    title="Failures before unhealthy"
                                    label="Failures before unhealthy"
                                    showLabel
                                    defaultValue={failures}
                                    autoComplete="off"
                                    info="Checks failed in a row, one a minute. Then it is restarted."
                                    onChange={(e) => setFailures(e.target.value)}
                                />
                            </Row>
                        </>
                    ) : null}
                </FormSection>

                <AddFormActions submit_label={service ? "Save" : "Add and start it"} loading={loading} error={error} onCancel={onCancel} />
            </Form>
        </AddModalShell>
    );
}
