import { useContext, useEffect, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Stack from "@moduletrace/twui/layout/Stack";
import { Plus } from "lucide-react";
import { AppContext } from "@/src/pages/__root";
import type { ComputerWithStatus, ServiceView } from "@/src/types";
import isPassThroughUser from "@/src/utils/rbac/is-pass-through-user";
import SettingsGroup from "../../(partials)/settings-group";
import SettingsList from "../../(partials)/settings-list";
import SettingsStatus from "../../(partials)/settings-status";
import fetchServices from "../(functions)/fetch-services";
import ServiceModal from "../(partials)/service-modal";
import ServiceRow from "../(partials)/service-row";

type Status = { error?: boolean; success?: boolean; msg?: string };

type Props = {
    /** Only this computer's, and new ones start on it (a computer's page). */
    computer_id?: number;
    /** The computers a new one may run on, when the page has no list. */
    computers?: ComputerWithStatus[];
};

/**
 * Services on the computers: each one's state, read again every 15
 * seconds, and the form to add or change one. A service running as the
 * computer's main user is the super admin's to change.
 */
export default function ServicesSection({ computer_id, computers: given }: Props) {
    const { pageProps } = useContext(AppContext);
    const [services, setServices] = useState<ServiceView[]>(
        (pageProps?.services || []).filter((service) => !computer_id || service.computer_id == computer_id),
    );
    const [editing, setEditing] = useState<ServiceView | "new">();
    const [status, setStatus] = useState<Status>();

    const is_super = isPassThroughUser({ user_types: pageProps?.user_types });
    const computers = (given || pageProps?.computers || []).filter((computer) => computer.connection != "ssh");

    const reload = async () => {
        const res = await fetchServices({ computer_id });

        if (res.success && res.payload) setServices(res.payload);

        return res;
    };

    useEffect(() => {
        const timer = setInterval(() => {
            if (document.visibilityState == "visible") reload();
        }, 15000);

        return () => clearInterval(timer);
    }, [computer_id]);

    const refresh = async ({ msg }: { msg: string }) => {
        setEditing(undefined);

        const res = await reload();

        setStatus(res.success ? { success: true, msg } : { error: true, msg: res.msg || "That worked, but the list couldn't be read." });
    };

    return (
        <Stack className="w-full gap-4! items-stretch">
            <SettingsGroup
                title="Services"
                description="A service is a process Cobble keeps running on a computer: a web server, a worker, a bridge. It runs as a bot's own account inside that bot's folder, or (super admin) as the computer's main user. Every minute Cobble checks it is alive and healthy, and starts it again by its restart policy, waiting longer after each crash in a row. Give it a port and every container on Cobble's network reaches it at the computer's hostname and that port."
            >
                {editing ? (
                    <ServiceModal
                        service={editing == "new" ? undefined : editing}
                        computers={computers}
                        workspaces={pageProps?.workspaces || []}
                        bots={pageProps?.service_bots || []}
                        is_super={is_super}
                        computer_id={computer_id}
                        onSaved={(msg) => refresh({ msg })}
                        onCancel={() => setEditing(undefined)}
                    />
                ) : null}
                <SettingsList is_empty={!services.length} empty="No service yet.">
                    {services.map((service) => (
                        <ServiceRow
                            key={service.id}
                            service={service}
                            can_manage={is_super || (Boolean(service.bot_id) && service.bot_kind != "coordinator")}
                            onEdit={() => setEditing(service)}
                            onChanged={(msg) => refresh({ msg })}
                            onError={(msg) => setStatus({ error: true, msg })}
                        />
                    ))}
                </SettingsList>
                {!editing && computers.length ? (
                    <Button
                        title="Add a service"
                        type="button"
                        variant="ghost"
                        color="gray"
                        size="small"
                        onClick={() => setEditing("new")}
                        className="self-start gap-1!"
                    >
                        <Plus size={14} aria-hidden />
                        New service
                    </Button>
                ) : null}
                <SettingsStatus status={status} />
            </SettingsGroup>
        </Stack>
    );
}
