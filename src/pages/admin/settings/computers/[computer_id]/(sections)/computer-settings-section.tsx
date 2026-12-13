import { useContext } from "react";
import { AppContext } from "@/src/pages/__root";
import useLiveComputers from "@/src/hooks/use-live-computers";
import type { ComputerWithStatus } from "@/src/types";
import isPassThroughUser from "@/src/utils/rbac/is-pass-through-user";
import SettingsShell from "../../../(partials)/settings-shell";
import HostDirectoryMountsGroup from "../../../(partials)/host-directory-mounts-group";
import ServicesSection from "../../../services/(sections)/services-section";
import ComputerBotsGroup from "../(partials)/computer-bots-group";
import ComputerBrowserGroup from "../(partials)/computer-browser-group";
import ComputerDangerGroup from "../(partials)/computer-danger-group";
import ComputerDetailsGroup from "../(partials)/computer-details-group";
import ComputerOverviewGroup from "../(partials)/computer-overview-group";
import ComputerSshBrowserGroup from "../(partials)/computer-ssh-browser-group";
import ComputerSshGroup from "../(partials)/computer-ssh-group";
import ComputerWorkspacesGroup from "../(partials)/computer-workspaces-group";

/**
 * One computer's settings: its state and resources, its browser, direct
 * bot access, linked workspaces, and rebuilding, retrying or deleting it. Super admins edit and
 * manage the danger zone; admins see the rest.
 */
export default function ComputerSettingsSection() {
    const { pageProps } = useContext(AppContext);
    const initial = pageProps?.computer;
    const { computers, setComputers } = useLiveComputers({
        computers: initial ? [initial] : [],
    });

    if (!initial?.id) return null;

    const computer =
        computers.find((item) => item.id == initial.id) || initial;
    const name = computer.name || `Computer ${computer.id}`;
    const is_ssh = computer.connection == "ssh";
    const is_super_admin = isPassThroughUser({
        user_types: pageProps?.user_types,
    });

    const update = (next: ComputerWithStatus) =>
        setComputers((prev) =>
            prev.some((item) => item.id == next.id)
                ? prev.map((item) => (item.id == next.id ? { ...item, ...next } : item))
                : [...prev, next],
        );

    return (
        <SettingsShell
            title={name}
            description={
                computer.description ||
                is_ssh
                    ? "The SSH server, the bots that reach it, and its workspaces."
                    : "Its container, the bots that reach it, and its workspaces."
            }
        >
            <ComputerOverviewGroup computer={computer} />
            {is_super_admin ? (
                <ComputerDetailsGroup
                    computer={computer}
                    onUpdated={update}
                />
            ) : null}
            {is_super_admin && is_ssh ? <ComputerSshGroup computer={computer} /> : null}
            {is_super_admin && is_ssh ? <ComputerSshBrowserGroup computer={computer} onUpdated={update} /> : null}
            {is_super_admin && !is_ssh ? (
                <ComputerBrowserGroup computer={computer} onUpdated={update} />
            ) : null}
            <ComputerBotsGroup
                computer={computer}
                bots={pageProps?.bots || []}
                computer_bots={pageProps?.computer_bots || []}
                is_super_admin={is_super_admin}
            />
            <ComputerWorkspacesGroup
                computer={computer}
                workspaces={pageProps?.workspaces || []}
                computer_workspaces={pageProps?.computer_workspaces || []}
            />
            {is_ssh ? null : (
                <HostDirectoryMountsGroup
                    description="Folders on the host machine mounted in this computer. Every bot that reaches it sees each at hosts/<name> in its own folder."
                    mounts={pageProps?.computer_host_directories || []}
                />
            )}
            {is_ssh ? null : <ServicesSection computer_id={Number(computer.id)} computers={[computer]} />}
            {is_super_admin ? (
                <ComputerDangerGroup computer={computer} onUpdated={update} />
            ) : null}
        </SettingsShell>
    );
}
