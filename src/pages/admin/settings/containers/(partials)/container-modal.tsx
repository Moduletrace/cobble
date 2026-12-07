import { useState } from "react";
import { HardDrive, KeyRound, Plus } from "lucide-react";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import Select from "@moduletrace/twui/form/Select";
import Textarea from "@moduletrace/twui/form/Textarea";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import CodeEditor from "@/src/components/general/code-editor";
import FormSection from "@/src/components/general/form-section";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import { AppData } from "@/src/data/app-data";
import {
    CustomContainerRestartPolicies,
    CustomContainerSources,
    type CustomContainerRestartPolicy,
    type CustomContainerSource,
} from "@/src/dict/custom-container-dict";
import type { CustomContainerEnvRef, CustomContainerVolume } from "@/src/schemas/custom-container-schema";
import type { CustomContainerView } from "@/src/types";
import NewEnvModal from "../../(partials)/envs/new-env-modal";
import ContainerEnvRow from "./container-env-row";
import ContainerVolumeRow from "./container-volume-row";

type Props = {
    /** Edits this one; adds one when not given. */
    container?: CustomContainerView;
    /** The general envs it may read (Settings > Environment). */
    env_keys: { key: string; description: string }[];
    onSaved: (msg: string) => void;
    onCancel: () => void;
};

const lines = (text: string) =>
    text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

/**
 * Makes or changes a custom container, in sections: what it is and its
 * hostname, its image (pulled, or built from a Dockerfile), how it is
 * reached, its env (read from Settings > Environment, or a new env made
 * there), the folders it keeps, its health and restarts, and its limits.
 * A change to what it is made from recreates its container (its volumes
 * stay).
 */
export default function ContainerModal({ container, env_keys: initial_env_keys, onSaved, onCancel }: Props) {
    const [name, setName] = useState(container?.name || "");
    const [slug, setSlug] = useState(container?.slug || "");
    const [description, setDescription] = useState(container?.description || "");
    const [source, setSource] = useState<CustomContainerSource>(container?.source || "image");
    const [image, setImage] = useState(container?.source == "dockerfile" ? "" : container?.image || "");
    const [dockerfile, setDockerfile] = useState(container?.dockerfile || "");
    const [command, setCommand] = useState(container?.command || "");
    const [env, setEnv] = useState<CustomContainerEnvRef[]>(container?.env || []);
    const [env_keys, setEnvKeys] = useState(initial_env_keys);
    const [new_env, setNewEnv] = useState(false);
    const [port, setPort] = useState(container?.port ? String(container.port) : "");
    const [volumes, setVolumes] = useState<CustomContainerVolume[]>(container?.volumes || []);
    const [ports, setPorts] = useState((container?.published_ports || []).join("\n"));
    const [policy, setPolicy] = useState<CustomContainerRestartPolicy>(container?.restart_policy || "unless-stopped");
    const [health, setHealth] = useState(container?.health_command || "");
    const [interval, setIntervalSeconds] = useState(String(container?.health_interval_seconds || 30));
    const [retries, setRetries] = useState(String(container?.health_retries || 3));
    const [restartUnhealthy, setRestartUnhealthy] = useState(container ? container.restart_unhealthy : true);
    const [cpus, setCpus] = useState(String(container?.cpus || AppData.CustomContainerDefaultCpus));
    const [memory, setMemory] = useState(String(container?.memory_mb || AppData.CustomContainerDefaultMemoryMb));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const id = `container-${container?.id || "new"}`;
    const reached_at = `${slug.trim() || "hostname"}${port ? `:${port}` : ""}`;

    const submit = async () => {
        if (loading) return;

        const refs = env.filter((ref) => ref.key || ref.name);
        const kept = volumes.filter((volume) => volume.name || volume.target);

        if (refs.some((ref) => !ref.key || !ref.name)) {
            setError("Each variable needs an env picked from Environment and a name.");
            return;
        }

        if (kept.some((volume) => !volume.name || !volume.target)) {
            setError("Each volume needs a name and the path it is mounted at inside the container.");
            return;
        }

        if (
            !window.confirm(
                container
                    ? `Save ${container.name}? If its image, Dockerfile, env, volumes, ports, health check or limits changed, its container is recreated.`
                    : `Add ${name || "this container"}? Its image is ${source == "dockerfile" ? "built from the Dockerfile" : "pulled"} and it starts on Cobble's network.`,
            )
        ) {
            return;
        }

        setLoading(true);
        setError(undefined);

        const res = await postAdminApi({
            path: "containers/save-container",
            body: {
                container_id: container?.id,
                name,
                slug,
                description,
                source,
                image: source == "image" ? image : "",
                dockerfile: source == "dockerfile" ? dockerfile : "",
                command,
                env: refs,
                port: port ? Number(port) : null,
                volumes: kept,
                published_ports: lines(ports),
                restart_policy: policy,
                health_command: health,
                health_interval_seconds: Number(interval) || 30,
                health_retries: Number(retries) || 3,
                restart_unhealthy: restartUnhealthy,
                cpus: Number(cpus) || AppData.CustomContainerDefaultCpus,
                memory_mb: Number(memory) || AppData.CustomContainerDefaultMemoryMb,
                enabled: container ? container.enabled : true,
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
            title={container ? `Edit ${container.name}` : "Add a container"}
            description="A docker container Cobble runs beside your computers on its network, from a registry image or your own Dockerfile."
        >
            <Form className="w-full gap-6! items-stretch pt-5" onSubmit={submit}>
                <FormSection first title="Name and hostname" description="What it's called here, and the hostname computers and the app use to reach it on Cobble's network.">
                    <Row className="w-full gap-3! flex-nowrap items-start">
                        <Input id={`${id}-name`} title="Name" label="Name" showLabel placeholder="Postgres" defaultValue={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
                        <Input
                            id={`${id}-slug`}
                            title="Hostname"
                            label="Hostname"
                            showLabel
                            placeholder="postgres"
                            defaultValue={slug}
                            autoComplete="off"
                            info="Lowercase letters, digits and dashes."
                            onChange={(e) => setSlug(e.target.value)}
                        />
                    </Row>
                    <Input
                        id={`${id}-description`}
                        title="Description"
                        label="Description"
                        showLabel
                        placeholder="What it is for"
                        defaultValue={description}
                        autoComplete="off"
                        info="Bots read this when they list containers."
                        onChange={(e) => setDescription(e.target.value)}
                    />
                </FormSection>

                <FormSection title="Image" description="What it runs: an image pulled from a registry, or one Cobble builds from a Dockerfile you write.">
                    <Select
                        id={`${id}-source`}
                        title="Image from"
                        label="Image from"
                        showLabel
                        value={source}
                        options={CustomContainerSources.map((item) => ({ value: item.value, title: item.title }))}
                        changeHandler={(value) => setSource(value as CustomContainerSource)}
                    />
                    {source == "image" ? (
                        <Input
                            id={`${id}-image`}
                            title="Image"
                            label="Image"
                            showLabel
                            placeholder="postgres:17"
                            defaultValue={image}
                            autoComplete="off"
                            info="A name and tag from Docker Hub or another registry, e.g. redis:7 or ghcr.io/owner/app:1.2."
                            onChange={(e) => setImage(e.target.value)}
                        />
                    ) : (
                        <CodeEditor
                            title="Dockerfile"
                            mode="dockerfile"
                            content={dockerfile}
                            placeholder={'FROM python:3.12-slim\nRUN pip install --no-cache-dir fastapi uvicorn\nCMD ["uvicorn", "app:app", "--host", "0.0.0.0"]'}
                            info="Built with nothing beside it: what it needs comes from FROM, RUN and downloads (no COPY of local files). Never put a secret here; use Environment below. Saving a changed Dockerfile builds it again."
                            className="h-56"
                            onChange={setDockerfile}
                        />
                    )}
                    <Input
                        id={`${id}-command`}
                        title="Command"
                        label="Command (optional)"
                        showLabel
                        placeholder="Empty: the image's own"
                        defaultValue={command}
                        autoComplete="off"
                        className="font-mono"
                        info="Replaces the image's command, split like a shell would."
                        onChange={(e) => setCommand(e.target.value)}
                    />
                </FormSection>

                <FormSection
                    title="Network"
                    description={`Every computer and the app reach it at ${reached_at}. Nothing outside Docker does unless you publish a port on the host.`}
                >
                    <Input
                        id={`${id}-port`}
                        title="Port"
                        label="Port it serves on"
                        showLabel
                        placeholder="5432"
                        defaultValue={port}
                        autoComplete="off"
                        info="The port inside the container."
                        wrapperWrapperProps={{ className: "w-48" }}
                        onChange={(e) => setPort(e.target.value)}
                    />
                    <Textarea
                        id={`${id}-ports`}
                        title="Published ports"
                        label="Published on the host (optional)"
                        showLabel
                        rows={2}
                        placeholder="15432:5432"
                        defaultValue={ports}
                        info="One per line, host_port:container_port, on the host's loopback. Write 0.0.0.0:host_port:container_port to open it to the network."
                        className="font-mono"
                        onChange={(e) => setPorts(e.target.value)}
                    />
                </FormSection>

                <FormSection
                    title="Environment"
                    description="Its variables. Each value is read from Settings > Environment (general envs) when the container is made and never stored with it; changing a value there recreates the container with it."
                >
                    {env.length ? (
                        <Stack className="w-full gap-2! items-stretch">
                            {env.map((entry, index) => (
                                <ContainerEnvRow
                                    key={index}
                                    index={index}
                                    entry={entry}
                                    keys={env_keys}
                                    onChange={(next) => setEnv((rows) => rows.map((row, at) => (at == index ? next : row)))}
                                    onRemove={() => setEnv((rows) => rows.filter((_, at) => at != index))}
                                />
                            ))}
                        </Stack>
                    ) : (
                        <Span className="text-[13px] leading-5 text-ink-secondary">No variables yet.</Span>
                    )}
                    <Row className="w-full gap-2!">
                        {env_keys.length ? (
                            <Button
                                type="button"
                                variant="outlined"
                                color="gray"
                                size="small"
                                title="Add a variable read from an existing env"
                                onClick={() => setEnv((rows) => [...rows, { key: "", name: "" }])}
                                className="gap-1!"
                            >
                                <Plus size={14} aria-hidden />
                                Use an existing env
                            </Button>
                        ) : null}
                        <Button
                            type="button"
                            variant="outlined"
                            color="gray"
                            size="small"
                            title="Make a new env in Settings > Environment and add it here"
                            onClick={() => setNewEnv(true)}
                            className="gap-1!"
                        >
                            <KeyRound size={14} aria-hidden />
                            New env
                        </Button>
                    </Row>
                </FormSection>

                <FormSection
                    title="Volumes"
                    description="Folders it keeps. Each is a folder on Cobble's data volume, named here, mounted at its path inside the container, and kept when the container is recreated or deleted."
                >
                    {volumes.length ? (
                        <Stack className="w-full gap-2! items-stretch">
                            {volumes.map((volume, index) => (
                                <ContainerVolumeRow
                                    key={index}
                                    index={index}
                                    volume={volume}
                                    onChange={(next) => setVolumes((rows) => rows.map((row, at) => (at == index ? next : row)))}
                                    onRemove={() => setVolumes((rows) => rows.filter((_, at) => at != index))}
                                />
                            ))}
                        </Stack>
                    ) : (
                        <Span className="text-[13px] leading-5 text-ink-secondary">No volumes: everything inside it is lost when it's recreated.</Span>
                    )}
                    <Button
                        type="button"
                        variant="outlined"
                        color="gray"
                        size="small"
                        title="Add a volume"
                        onClick={() => setVolumes((rows) => [...rows, { name: "", target: "" }])}
                        className="self-start gap-1!"
                    >
                        <HardDrive size={14} aria-hidden />
                        Add a volume
                    </Button>
                </FormSection>

                <FormSection
                    title="Health and restarts"
                    description="When docker starts it again, and how Cobble tells it is healthy. Cobble checks every minute."
                >
                    <Select
                        id={`${id}-policy`}
                        title="Restart"
                        label="Restart"
                        showLabel
                        value={policy}
                        options={CustomContainerRestartPolicies.map((item) => ({ value: item.value, title: item.title }))}
                        changeHandler={(value) => setPolicy(value as CustomContainerRestartPolicy)}
                    />
                    <Input
                        id={`${id}-health`}
                        title="Health check"
                        label="Health check (optional)"
                        showLabel
                        placeholder="pg_isready -U postgres"
                        defaultValue={health}
                        autoComplete="off"
                        info="A command run inside it with sh -c; exit 0 is healthy."
                        className="font-mono"
                        onChange={(e) => setHealth(e.target.value)}
                    />
                    {health.trim() ? (
                        <>
                            <Row className="w-full gap-3! flex-nowrap items-start">
                                <Input
                                    id={`${id}-interval`}
                                    title="Checked every (seconds)"
                                    label="Checked every (seconds)"
                                    showLabel
                                    defaultValue={interval}
                                    autoComplete="off"
                                    onChange={(e) => setIntervalSeconds(e.target.value)}
                                />
                                <Input
                                    id={`${id}-retries`}
                                    title="Failures before unhealthy"
                                    label="Failures before unhealthy"
                                    showLabel
                                    defaultValue={retries}
                                    autoComplete="off"
                                    onChange={(e) => setRetries(e.target.value)}
                                />
                            </Row>
                            <Checkbox
                                title="Restart it when unhealthy"
                                label="Restart it when unhealthy (docker itself never does)"
                                checked={restartUnhealthy}
                                changeHandler={setRestartUnhealthy}
                            />
                        </>
                    ) : null}
                </FormSection>

                <FormSection title="Resources" description="The most of the host it may use.">
                    <Row className="w-full gap-3! flex-nowrap items-start">
                        <Input id={`${id}-cpus`} title="CPUs" label="CPUs" showLabel defaultValue={cpus} autoComplete="off" info="e.g. 0.5, 1, 2" onChange={(e) => setCpus(e.target.value)} />
                        <Input
                            id={`${id}-memory`}
                            title="Memory (MB)"
                            label="Memory (MB)"
                            showLabel
                            defaultValue={memory}
                            autoComplete="off"
                            info="1024 is 1 GB."
                            onChange={(e) => setMemory(e.target.value)}
                        />
                    </Row>
                </FormSection>

                <AddFormActions submit_label={container ? "Save" : "Add and start it"} loading={loading} error={error} onCancel={onCancel} />
            </Form>
            {new_env ? (
                <NewEnvModal
                    onSaved={(list, key) => {
                        setEnvKeys(list.map((item) => ({ key: item.key, description: item.description || "" })));
                        setEnv((rows) => [...rows.filter((row) => row.key || row.name), { key, name: key }]);
                        setNewEnv(false);
                    }}
                    onCancel={() => setNewEnv(false)}
                />
            ) : null}
        </AddModalShell>
    );
}
