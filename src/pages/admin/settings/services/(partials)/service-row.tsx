import { useState } from "react";
import { Activity, FileText, Pencil, Play, RotateCw, Square, Trash2 } from "lucide-react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import IconTile from "@/src/components/general/icon-tile";
import LogsModal from "@/src/components/general/logs-modal";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ServiceView } from "@/src/types";
import relativeTime from "@/src/utils/relative-time";
import serviceStatusLabel from "@/src/utils/service-status-label";
import SettingsListRow from "@/src/pages/admin/settings/(partials)/settings-list-row";
import SettingsRowMenu from "@/src/pages/admin/settings/(partials)/settings-row-menu";
import SettingsRowMenuItem from "@/src/pages/admin/settings/(partials)/settings-row-menu-item";
import SettingsRowMenuPanel from "@/src/pages/admin/settings/(partials)/settings-row-menu-panel";

type Props = {
    service: ServiceView;
    /**
     * Whether the viewer may change it (a main-user service is the super
     * admin's alone).
     */
    can_manage: boolean;
    onEdit: () => void;
    /** After an action: the message and the service as it now stands. */
    onChanged: (msg: string) => void;
    onError: (msg: string) => void;
};

/**
 * One service: what it is, where it runs and as whom, how it is doing,
 * and what can be done with it.
 */
export default function ServiceRow({ service, can_manage, onEdit, onChanged, onError }: Props) {
    const [busy, setBusy] = useState<string>();
    const [logs, setLogs] = useState(false);

    const status = serviceStatusLabel({ service });

    const act = async (action: "restart" | "stop" | "start" | "delete") => {
        const question = {
            restart: `Restart ${service.name}?`,
            stop: `Stop ${service.name}? It stays stopped until you start it.`,
            start: `Start ${service.name}?`,
            delete: `Delete ${service.name}? It is stopped and its log is deleted. Its files stay.`,
        }[action];

        if (!window.confirm(question)) return;

        setBusy(action);

        const res = await postAdminApi({ path: "services/control-service", body: { service_id: service.id, action } });

        setBusy(undefined);

        if (!res.success) {
            onError(res.msg || "That didn't work.");
            return;
        }

        onChanged(res.msg || "Done.");
    };

    const facts = [
        service.computer_name,
        service.runs_as,
        service.workspace_name ? `in ${service.workspace_name}` : "",
        service.address || "",
    ].filter(Boolean);

    const timing = service.started_at && service.pid ? `up since ${relativeTime({ at: service.started_at })}` : "";
    const checked = service.checked_at ? `checked ${relativeTime({ at: service.checked_at })}` : "not checked yet";

    return (
        <Stack className="w-full gap-0! items-stretch border-b border-solid border-hairline py-1 last:border-b-0">
            {logs ? (
                <LogsModal
                    title={`${service.name} log`}
                    description={`The end of its output on ${service.computer_name}, each start marked. Env values are hidden.`}
                    url={`/api/admin/services/service-log?service_id=${service.id}`}
                    onClose={() => setLogs(false)}
                />
            ) : null}
            <SettingsListRow
                avatar={<IconTile Icon={Activity} />}
                title={service.name}
                badge={status.title}
                badge_tone={status.fault ? "error" : undefined}
                subtitle={facts.join(" · ")}
                onOpen={can_manage ? onEdit : undefined}
            >
                <SettingsRowMenu title={`${service.name} menu`} disabled={Boolean(busy)}>
                    <SettingsRowMenuPanel>
                        <SettingsRowMenuItem icon={FileText} title="Log" onClick={() => setLogs(true)} />
                        {can_manage ? (
                            <>
                                <SettingsRowMenuItem icon={Pencil} title="Edit" onClick={onEdit} />
                                <SettingsRowMenuItem icon={RotateCw} title="Restart" onClick={() => act("restart")} />
                                {service.enabled ? (
                                    <SettingsRowMenuItem icon={Square} title="Stop" description="It stays stopped until you start it." onClick={() => act("stop")} />
                                ) : (
                                    <SettingsRowMenuItem icon={Play} title="Start" onClick={() => act("start")} />
                                )}
                                <SettingsRowMenuItem
                                    icon={Trash2}
                                    title="Delete"
                                    description="Stops it and deletes its log. Its files stay."
                                    onClick={() => act("delete")}
                                />
                            </>
                        ) : null}
                    </SettingsRowMenuPanel>
                </SettingsRowMenu>
            </SettingsListRow>
            <Stack className="w-full gap-1! items-stretch px-3 pb-2">
                <Span className="font-mono text-[12px] leading-4 text-ink-secondary truncate">{service.command}</Span>
                <Span className="text-[12px] leading-4 text-ink-secondary">
                    {[timing, service.restart_count ? `restarted ${service.restart_count} times` : "", checked].filter(Boolean).join(" · ")}
                </Span>
                {service.last_error && service.enabled ? (
                    <Span className="text-[12px] leading-4 text-ink">{service.last_error}</Span>
                ) : null}
            </Stack>
        </Stack>
    );
}
