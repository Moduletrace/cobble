import { useState } from "react";
import { Boxes, FileText, Pencil, Play, RefreshCcw, RotateCw, Square, Trash2 } from "lucide-react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import IconTile from "@/src/components/general/icon-tile";
import LogsModal from "@/src/components/general/logs-modal";
import { CustomContainerStatuses } from "@/src/dict/custom-container-dict";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { CustomContainerView } from "@/src/types";
import relativeTime from "@/src/utils/relative-time";
import SettingsListRow from "@/src/pages/admin/settings/(partials)/settings-list-row";
import SettingsRowMenu from "@/src/pages/admin/settings/(partials)/settings-row-menu";
import SettingsRowMenuItem from "@/src/pages/admin/settings/(partials)/settings-row-menu-item";
import SettingsRowMenuPanel from "@/src/pages/admin/settings/(partials)/settings-row-menu-panel";

type Props = {
    container: CustomContainerView;
    onEdit: () => void;
    onChanged: (msg: string) => void;
    onError: (msg: string) => void;
};

type Action = "start" | "stop" | "restart" | "recreate" | "delete";

const Questions: Record<Action, (name: string) => string> = {
    start: (name) => `Start ${name}?`,
    stop: (name) => `Stop ${name}? It stays stopped until you start it.`,
    restart: (name) => `Restart ${name}? Its files stay.`,
    recreate: (name) => `Pull ${name}'s image again and recreate it? Its volumes stay; anything else inside it is lost.`,
    delete: (name) => `Delete ${name}? The container is removed. Its data folder on the host is kept.`,
};

/**
 * One custom container: its image, where computers reach it, how it is
 * doing, and what can be done with it.
 */
export default function ContainerRow({ container, onEdit, onChanged, onError }: Props) {
    const [busy, setBusy] = useState<Action>();
    const [logs, setLogs] = useState(false);

    const status = CustomContainerStatuses.find((item) => item.value == container.status)?.title || "Unknown";
    const fault = container.enabled && ["failed", "unhealthy", "exited", "missing", "restarting"].includes(container.status);

    const act = async (action: Action) => {
        if (!window.confirm(Questions[action](container.name))) return;

        setBusy(action);

        const res = await postAdminApi({ path: "containers/control-container", body: { container_id: container.id, action } });

        setBusy(undefined);

        if (!res.success) {
            onError(res.msg || "That didn't work.");
            return;
        }

        onChanged(res.msg || "Done.");
    };

    const facts = [container.image, `reached at ${container.address}`, ...container.published_ports.map((port) => `host ${port}`)];
    const timing = [
        container.started_at && container.status == "running" ? `up since ${relativeTime({ at: container.started_at })}` : "",
        container.restart_count ? `restarted ${container.restart_count} times` : "",
        container.checked_at ? `checked ${relativeTime({ at: container.checked_at })}` : "",
    ].filter(Boolean);

    return (
        <Stack className="w-full gap-0! items-stretch border-b border-solid border-hairline py-1 last:border-b-0">
            {logs ? (
                <LogsModal
                    title={`${container.name} log`}
                    description="The end of its output, with docker's timestamps. Its env values are hidden."
                    url={`/api/admin/containers/container-log?container_id=${container.id}`}
                    onClose={() => setLogs(false)}
                />
            ) : null}
            <SettingsListRow
                avatar={<IconTile Icon={Boxes} />}
                title={container.name}
                badge={status}
                badge_tone={fault ? "error" : undefined}
                subtitle={facts.join(" · ")}
                onOpen={onEdit}
            >
                <SettingsRowMenu title={`${container.name} menu`} disabled={Boolean(busy)}>
                    <SettingsRowMenuPanel>
                        <SettingsRowMenuItem icon={FileText} title="Log" onClick={() => setLogs(true)} />
                        <SettingsRowMenuItem icon={Pencil} title="Edit" onClick={onEdit} />
                        <SettingsRowMenuItem icon={RotateCw} title="Restart" onClick={() => act("restart")} />
                        {container.enabled ? (
                            <SettingsRowMenuItem icon={Square} title="Stop" description="It stays stopped until you start it." onClick={() => act("stop")} />
                        ) : (
                            <SettingsRowMenuItem icon={Play} title="Start" onClick={() => act("start")} />
                        )}
                        <SettingsRowMenuItem
                            icon={RefreshCcw}
                            title="Recreate"
                            description="Pulls its image again and makes the container anew. Its volumes stay."
                            onClick={() => act("recreate")}
                        />
                        <SettingsRowMenuItem
                            icon={Trash2}
                            title="Delete"
                            description="Removes the container. Its data folder is kept."
                            onClick={() => act("delete")}
                        />
                    </SettingsRowMenuPanel>
                </SettingsRowMenu>
            </SettingsListRow>
            <Stack className="w-full gap-1! items-stretch px-3 pb-2">
                {timing.length ? <Span className="text-[12px] leading-4 text-ink-secondary">{timing.join(" · ")}</Span> : null}
                {container.last_error && container.enabled ? (
                    <Span className="text-[12px] leading-4 text-ink">{container.last_error}</Span>
                ) : null}
            </Stack>
        </Stack>
    );
}
