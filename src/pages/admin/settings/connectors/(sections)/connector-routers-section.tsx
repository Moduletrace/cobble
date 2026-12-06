import { useContext, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import { Plus } from "lucide-react";
import { AppContext } from "@/src/pages/__root";
import type { ConnectorAppsPagePayload } from "@/src/types";
import SettingsGroup from "../../(partials)/settings-group";
import SettingsList from "../../(partials)/settings-list";
import SettingsStatus from "../../(partials)/settings-status";
import useConnectorRouters from "../(hooks)/use-connector-routers";
import ConnectorRouterModal from "../(partials)/connector-router-modal";
import ConnectorRouterRow from "../(partials)/connector-router-row";

type Status = { error?: boolean; success?: boolean; msg?: string };

/**
 * One connection's routers: the Routers tab of its page. A router is a named
 * set of the connection's connected apps that a bot reaches through four
 * tools (search, read arguments, run, connect), so ten apps with 80 tools
 * each cost a bot's prompt four tool definitions instead of 800.
 */
export default function ConnectorRoutersSection() {
    const { pageProps } = useContext(AppContext);
    const page = pageProps?.connector_apps_page as ConnectorAppsPagePayload | undefined;
    const { payload, error, refresh } = useConnectorRouters({ connection_id: page?.connection.id || 0 });
    const [status, setStatus] = useState<Status>();
    const [adding, setAdding] = useState(false);

    if (!page) return null;

    const { connection, targets, my_bots } = page;
    const routers = payload?.routers || [];
    const choices = payload?.choices || [];

    const changed = async (msg: string) => {
        setAdding(false);
        setStatus({ success: true, msg });
        await refresh();
    };

    return (
        <SettingsGroup
            title="Routers"
            description={`A router reaches several of ${connection.name}'s connected apps through four tools of its own instead of every app's tools: the bot searches for the tool it needs, reads its arguments and runs it. Give it to every bot, to a workspace, or to your own runs on a bot, as for an app. An app a bot reaches through a router never lists its own tools there, even when it was also given directly.`}
        >
            {targets.can_edit ? (
                <Row className="w-full justify-end">
                    <Button
                        title="New router"
                        type="button"
                        variant="outlined"
                        color="gray"
                        beforeIcon={<Plus size={14} aria-hidden />}
                        onClick={() => setAdding(true)}
                    >
                        New router
                    </Button>
                </Row>
            ) : null}
            <SettingsList
                is_empty={Boolean(payload) && !routers.length}
                empty={
                    targets.can_edit
                        ? "No routers yet. Make one to reach several connected apps through a few tools."
                        : "No routers yet. A super admin makes them."
                }
            >
                {routers.map((router) => (
                    <ConnectorRouterRow
                        key={router.id}
                        router={router}
                        connection_name={connection.name}
                        choices={choices}
                        targets={targets}
                        bots={my_bots}
                        onChanged={changed}
                        onError={(msg) => setStatus({ error: true, msg })}
                    />
                ))}
            </SettingsList>
            <SettingsStatus status={error ? { error: true, msg: error } : status} />
            {adding ? (
                <ConnectorRouterModal
                    connection_id={connection.id}
                    connection_name={connection.name}
                    choices={choices}
                    onSaved={changed}
                    onCancel={() => setAdding(false)}
                />
            ) : null}
        </SettingsGroup>
    );
}
