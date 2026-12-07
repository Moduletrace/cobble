import { useContext, useEffect, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Stack from "@moduletrace/twui/layout/Stack";
import { Plus } from "lucide-react";
import { AppContext } from "@/src/pages/__root";
import type { CustomContainerView } from "@/src/types";
import SettingsGroup from "../../(partials)/settings-group";
import SettingsList from "../../(partials)/settings-list";
import SettingsStatus from "../../(partials)/settings-status";
import fetchContainers from "../(functions)/fetch-containers";
import ContainerModal from "../(partials)/container-modal";
import ContainerRow from "../(partials)/container-row";

type Status = { error?: boolean; success?: boolean; msg?: string };

/**
 * Every custom container and its state, read again every 15 seconds,
 * and the form to add or change one.
 */
export default function ContainersSection() {
    const { pageProps } = useContext(AppContext);
    const [containers, setContainers] = useState<CustomContainerView[]>(pageProps?.custom_containers || []);
    const [editing, setEditing] = useState<CustomContainerView | "new">();
    const [status, setStatus] = useState<Status>();

    const reload = async () => {
        const res = await fetchContainers();

        if (res.success && res.payload) setContainers(res.payload);

        return res;
    };

    useEffect(() => {
        const timer = setInterval(() => {
            if (document.visibilityState == "visible") reload();
        }, 15000);

        return () => clearInterval(timer);
    }, []);

    const refresh = async ({ msg }: { msg: string }) => {
        setEditing(undefined);

        const res = await reload();

        setStatus(res.success ? { success: true, msg } : { error: true, msg: res.msg || "That worked, but the list couldn't be read." });
    };

    return (
        <Stack className="w-full gap-4! items-stretch">
            <SettingsGroup
                title="Containers"
                description="Run any docker image beside your computers: a database, a cache, an app your bots use. Each joins Cobble's network under its hostname, so every computer reaches it at hostname:port. Its volumes are folders on the data volume, kept when it is recreated or deleted. Its env values come from Settings > Environment, and its image can be built from a Dockerfile. Docker restarts it by its restart policy, and Cobble checks it every minute: one docker lost is set up again, and one marked unhealthy is restarted."
            >
                {editing ? (
                    <ContainerModal
                        container={editing == "new" ? undefined : editing}
                        env_keys={pageProps?.container_env_keys || []}
                        onSaved={(msg) => refresh({ msg })}
                        onCancel={() => setEditing(undefined)}
                    />
                ) : null}
                <SettingsList is_empty={!containers.length} empty="No container yet.">
                    {containers.map((container) => (
                        <ContainerRow
                            key={container.id}
                            container={container}
                            onEdit={() => setEditing(container)}
                            onChanged={(msg) => refresh({ msg })}
                            onError={(msg) => setStatus({ error: true, msg })}
                        />
                    ))}
                </SettingsList>
                {!editing ? (
                    <Button
                        title="Add a container"
                        type="button"
                        variant="ghost"
                        color="gray"
                        size="small"
                        onClick={() => setEditing("new")}
                        className="self-start gap-1!"
                    >
                        <Plus size={14} aria-hidden />
                        New container
                    </Button>
                ) : null}
                <SettingsStatus status={status} />
            </SettingsGroup>
        </Stack>
    );
}
