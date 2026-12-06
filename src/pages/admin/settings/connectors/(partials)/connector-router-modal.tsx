import { useState } from "react";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { Plus } from "lucide-react";
import Textarea from "@moduletrace/twui/form/Textarea";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ConnectorRouterApp, ConnectorRouterRecord } from "@/src/types";
import {
    routerAppCatalog,
    routerPicksFromApps,
    setRouterPick,
    type RouterPick,
} from "@/src/utils/router-pick-options";
import SettingsStatus from "../../(partials)/settings-status";
import ConnectorRouterPickModal from "./connector-router-pick-modal";
import ConnectorRouterPickRow from "./connector-router-pick-row";

type Props = {
    connection_id: number;
    connection_name: string;
    /**
     * The router being changed; left out, a new one is made.
     */
    router?: ConnectorRouterRecord;
    /**
     * The connection's connected apps a router may pick.
     */
    choices: ConnectorRouterApp[];
    onSaved: (msg: string) => void;
    onCancel: () => void;
};

/**
 * Makes or changes a router: a name, what it is for, and which of the
 * connection's connected apps it reaches, each with every account or
 * particular ones (added one app at a time through Add app). A bot given the router gets four
 * tools that search, describe and run those apps' tools, instead of every
 * tool of every app.
 */
export default function ConnectorRouterModal({
    connection_id,
    connection_name,
    router,
    choices,
    onSaved,
    onCancel,
}: Props) {
    const [name, setName] = useState(router?.name || "");
    const [description, setDescription] = useState(router?.description || "");
    const [enabled, setEnabled] = useState(router ? router.enabled : true);
    const [picks, setPicks] = useState<RouterPick[]>(routerPicksFromApps({ apps: router?.apps || [] }));
    /**
     * The Add app modal: `0` to add one, an app's id to change its accounts.
     */
    const [picking, setPicking] = useState<number>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();
    const catalog = routerAppCatalog({ choices, held: router?.apps });

    const submit = async () => {
        if (loading) return;

        if (!picks.length) {
            setError("Add at least one app.");
            return;
        }

        if (!window.confirm(router ? `Save the changes to ${router.name}?` : `Make the router ${name.trim() || ""}?`)) return;

        setLoading(true);
        setError(undefined);

        const res = await postAdminApi({
            path: "connectors/save-router",
            body: {
                router_id: router?.id,
                connection_id,
                name,
                description,
                enabled,
                apps: picks,
            },
        });

        setLoading(false);

        if (!res.success) {
            setError(res.msg || "Couldn't save the router.");
            return;
        }

        onSaved(res.msg || `Saved ${name}.`);
    };

    return (
        <AddModalShell
            open
            setOpen={(next) => !next && onCancel()}
            title={router ? `Edit ${router.name}` : "New router"}
            description={`A router reaches several of ${connection_name}'s connected apps through four tools: search, read arguments, run, and connect. Its apps' own tools never fill a bot's prompt, however many there are.`}
        >
            <Form className="w-full gap-4! items-stretch pt-4" onSubmit={submit}>
                <Input
                    id="router-name"
                    title="Name"
                    label="Name"
                    showLabel
                    placeholder="Work apps"
                    defaultValue={name}
                    onChange={(event) => setName(event.target.value)}
                />
                <Textarea
                    id="router-description"
                    title="What it is for"
                    label="What it is for"
                    showLabel
                    rows={2}
                    placeholder="Email, calendar and docs for the team's day-to-day work."
                    defaultValue={description}
                    onChange={(event) => setDescription(event.target.value)}
                />
                <Stack className="w-full gap-1.5! items-stretch">
                    <Row className="w-full items-center gap-2!">
                        <Span className="grow text-sm leading-5 font-bold text-ink">Apps</Span>
                        <Button
                            title="Add an app to this router"
                            type="button"
                            variant="outlined"
                            color="gray"
                            size="small"
                            beforeIcon={<Plus size={12} aria-hidden />}
                            className="shrink-0 gap-1! text-[12px] leading-4"
                            onClick={() => setPicking(0)}
                        >
                            Add app
                        </Button>
                    </Row>
                    {picks.length ? (
                        <Stack className="w-full py-1 gap-0! items-stretch rounded-default border border-solid border-hairline bg-surface">
                            {picks.map((pick) => (
                                <ConnectorRouterPickRow
                                    key={pick.connector_id}
                                    pick={pick}
                                    app={catalog.find((app) => app.id == pick.connector_id)}
                                    onEdit={() => setPicking(pick.connector_id)}
                                    onRemove={() =>
                                        setPicks((current) =>
                                            current.filter((entry) => entry.connector_id != pick.connector_id),
                                        )
                                    }
                                />
                            ))}
                        </Stack>
                    ) : (
                        <Span className="text-xs leading-4 text-ink-secondary">
                            No apps yet. Add one, with every account or particular ones.
                        </Span>
                    )}
                </Stack>
                <Checkbox title="On" label="On: bots it is given to reach it" checked={enabled} changeHandler={setEnabled} />
                <AddFormActions submit_label={router ? "Save" : "Make router"} loading={loading} onCancel={onCancel} />
                <SettingsStatus status={error ? { error: true, msg: error } : undefined} />
            </Form>
            {picking !== undefined ? (
                <ConnectorRouterPickModal
                    catalog={catalog}
                    picks={picks}
                    connector_id={picking || undefined}
                    onPick={(pick) => {
                        setPicks((current) => setRouterPick({ picks: current, pick }));
                        setPicking(undefined);
                        setError(undefined);
                    }}
                    onCancel={() => setPicking(undefined)}
                />
            ) : null}
        </AddModalShell>
    );
}
