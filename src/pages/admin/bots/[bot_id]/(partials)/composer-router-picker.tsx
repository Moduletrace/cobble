import { useEffect, useState } from "react";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import Form from "@moduletrace/twui/form/Form";
import SearchSelect from "@moduletrace/twui/form/SearchSelect";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ConnectorConnectionRecord, ConnectorConnectionsPayload, ConnectorRouterRecord } from "@/src/types";
import ComposerRouterOption from "./composer-router-option";

type Props = {
    bot_id: number;
    workspace_id?: number | null;
    onAdded: (msg: string) => void;
    onCancel: () => void;
};

/**
 * Adds a router to this bot for the person chatting: pick the connection,
 * then one of its routers not already reaching the bot here. Its apps then
 * reach their runs on the bot through the router's tools, with the accounts
 * those runs reach.
 */
export default function ComposerRouterPicker({ bot_id, workspace_id, onAdded, onCancel }: Props) {
    const [connections, setConnections] = useState<ConnectorConnectionRecord[]>();
    const [connection_id, setConnectionId] = useState(0);
    const [items, setItems] = useState<ConnectorRouterRecord[]>();
    const [router_id, setRouterId] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    useEffect(() => {
        let live = true;

        void (async () => {
            const res = await fetchApi<Record<string, unknown>, APIResponseObject<ConnectorConnectionsPayload>>(
                "/api/admin/connectors/connections",
                { method: "GET" },
            );

            if (!live) return;

            if (!res.success) {
                setError(res.msg || "Couldn't read the connections.");
                return;
            }

            const all = res.singleRes?.connections || [];
            setConnections(all);
            setConnectionId(Number(all[0]?.id) || 0);
        })();

        return () => {
            live = false;
        };
    }, []);

    useEffect(() => {
        if (!connection_id) return;

        let live = true;
        const params = new URLSearchParams({ bot_id: String(bot_id), connection_id: String(connection_id) });

        if (workspace_id) params.set("workspace_id", String(workspace_id));

        setItems(undefined);
        setRouterId(0);

        void (async () => {
            const res = await fetchApi<
                Record<string, unknown>,
                APIResponseObject<{ attachable: ConnectorRouterRecord[] }>
            >(`/api/admin/connectors/bot-routers?${params.toString()}`, { method: "GET" });

            if (!live) return;

            if (!res.success) {
                setError(res.msg || "Couldn't read that connection's routers.");
                return;
            }

            setItems(res.singleRes?.attachable || []);
        })();

        return () => {
            live = false;
        };
    }, [bot_id, workspace_id, connection_id]);

    const add = async () => {
        const router = items?.find((item) => item.id == router_id);

        if (!router) {
            setError("Pick a router first.");
            return;
        }

        setBusy(true);
        setError(undefined);

        const res = await postAdminApi({
            path: "connectors/set-bot-router",
            body: { bot_id, router_id: router.id, attached: true },
        });

        setBusy(false);

        if (!res.success) {
            setError(res.msg || `Couldn't add ${router.name}.`);
            return;
        }

        onAdded(`${router.name} is now on this bot, for your runs.`);
    };

    return (
        <AddModalShell
            open
            setOpen={(next) => {
                if (!next) onCancel();
            }}
            title="Add a router"
            description="A router reaches several connected apps through a few tools instead of each app's own, so the bot's context stays small."
        >
            <Form submitHandler={() => void add()} className="w-full flex-col gap-3! items-stretch">
                <SearchSelect
                    id="composer-router-connection"
                    title="Connection"
                    options={(connections || []).map((connection) => ({
                        title: connection.name,
                        value: String(connection.id),
                    }))}
                    defaultValues={connection_id ? [String(connection_id)] : []}
                    changeHandler={(value) => {
                        const picked = Array.isArray(value) ? value[0] : value;
                        setConnectionId(Number(picked) || 0);
                    }}
                />

                {items === undefined ? (
                    <Span className="text-xs leading-4 text-ink-secondary">Reading routers...</Span>
                ) : items.length ? (
                    <Stack className="w-full max-h-52 overflow-y-auto py-1 gap-0! items-stretch rounded-default border border-solid border-hairline bg-surface">
                        {items.map((router) => (
                            <ComposerRouterOption
                                key={router.id}
                                router={router}
                                picked={router.id == router_id}
                                onPick={() => setRouterId(router.id)}
                            />
                        ))}
                    </Stack>
                ) : (
                    <Span className="text-xs leading-4 text-ink-secondary">
                        Nothing to add: this connection has no router, or every one already reaches this bot. A super
                        admin makes routers in Settings &gt; Connectors.
                    </Span>
                )}

                <AddFormActions submit_label="Add" loading={busy} error={error} onCancel={onCancel} />
            </Form>
        </AddModalShell>
    );
}
