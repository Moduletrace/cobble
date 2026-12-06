import { useState } from "react";
import Row from "@moduletrace/twui/layout/Row";
import Stack from "@moduletrace/twui/layout/Stack";
import { Pencil, Route, Trash2, Users } from "lucide-react";
import IconTile from "@/src/components/general/icon-tile";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ConnectorRouterApp, ConnectorRouterRecord, ExtensionTargets } from "@/src/types";
import SettingsListRow from "../../(partials)/settings-list-row";
import SettingsRowMenu from "../../(partials)/settings-row-menu";
import SettingsRowMenuItem from "../../(partials)/settings-row-menu-item";
import SettingsRowMenuPanel from "../../(partials)/settings-row-menu-panel";
import ConnectorAccessModal from "./connector-access-modal";
import ConnectorRouterAppTag from "./connector-router-app-tag";
import ConnectorRouterModal from "./connector-router-modal";

type Props = {
    router: ConnectorRouterRecord;
    connection_name: string;
    choices: ConnectorRouterApp[];
    targets: ExtensionTargets;
    bots: { id: number; name: string }[];
    onChanged: (msg: string) => void | Promise<void>;
    onError: (msg: string) => void;
};

/**
 * One router of a connection: its apps, where it reaches, and (for a super
 * admin) editing and deleting it. Anyone may give it to their own runs on a
 * bot.
 */
export default function ConnectorRouterRow({
    router,
    connection_name,
    choices,
    targets,
    bots,
    onChanged,
    onError,
}: Props) {
    const [open, setOpen] = useState<"access" | "edit">();
    const [deleting, setDeleting] = useState(false);

    const saved = async (msg: string) => {
        setOpen(undefined);
        await onChanged(msg);
    };

    const remove = async () => {
        if (!window.confirm(`Delete ${router.name}? Bots it was given to lose its apps, unless they reach them another way.`)) {
            return;
        }

        setDeleting(true);

        const res = await postAdminApi({ path: "connectors/delete-router", body: { router_id: router.id } });

        setDeleting(false);

        if (!res.success) {
            onError(res.msg || "Couldn't delete the router.");
            return;
        }

        await onChanged(res.msg || `Deleted ${router.name}.`);
    };

    const reaches = [
        router.all_bots ? "Every bot, every user" : "",
        router.workspace_ids.length
            ? `${router.workspace_ids.length} ${router.workspace_ids.length == 1 ? "workspace" : "workspaces"}`
            : "",
        router.bot_ids.length ? `Your runs on ${router.bot_ids.length} ${router.bot_ids.length == 1 ? "bot" : "bots"}` : "",
    ]
        .filter(Boolean)
        .join(" · ");

    return (
        <Stack className="w-full gap-2! items-stretch border-0 border-b border-solid border-hairline pb-3 last:border-b-0">
            <SettingsListRow
                avatar={<IconTile Icon={Route} />}
                title={router.name}
                badge={router.enabled ? undefined : "Off"}
                onOpen={targets.can_edit ? () => setOpen("edit") : undefined}
                subtitle={[
                    `${router.apps.length} ${router.apps.length == 1 ? "app" : "apps"}`,
                    reaches || "Not given to a bot yet",
                    router.description,
                ]
                    .filter(Boolean)
                    .join(" · ")}
            >
                <SettingsRowMenu title={`${router.name} menu`}>
                    <SettingsRowMenuPanel>
                        <SettingsRowMenuItem icon={Users} title="Who gets it" onClick={() => setOpen("access")} />
                        {targets.can_edit ? (
                            <SettingsRowMenuItem icon={Pencil} title="Edit" onClick={() => setOpen("edit")} />
                        ) : null}
                        {targets.can_edit ? (
                            <SettingsRowMenuItem icon={Trash2} title="Delete" loading={deleting} onClick={() => void remove()} />
                        ) : null}
                    </SettingsRowMenuPanel>
                </SettingsRowMenu>
            </SettingsListRow>

            {router.apps.length ? (
                <Row className="w-full gap-1.5! flex-wrap pl-14">
                    {router.apps.map((app) => (
                        <ConnectorRouterAppTag key={app.id} app={app} />
                    ))}
                </Row>
            ) : null}

            {open == "access" ? (
                <ConnectorAccessModal
                    subject={{ kind: "router", id: router.id, name: router.name, all_bots: router.all_bots }}
                    access={{ bot_ids: router.bot_ids, workspace_ids: router.workspace_ids }}
                    targets={targets}
                    bots={bots}
                    onSaved={saved}
                    onCancel={() => setOpen(undefined)}
                />
            ) : null}

            {open == "edit" ? (
                <ConnectorRouterModal
                    connection_id={router.connection_id}
                    connection_name={connection_name}
                    router={router}
                    choices={choices}
                    onSaved={saved}
                    onCancel={() => setOpen(undefined)}
                />
            ) : null}
        </Stack>
    );
}
