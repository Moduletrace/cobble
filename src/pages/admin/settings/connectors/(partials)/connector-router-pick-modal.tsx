import { useState } from "react";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import SearchSelect from "@moduletrace/twui/form/SearchSelect";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import type { ConnectorRouterApp } from "@/src/types";
import type { RouterPick } from "@/src/utils/router-pick-options";
import ConnectorRouterAccountCheck from "./connector-router-account-check";

type Props = {
    /**
     * Every app the router can name, with its accounts.
     */
    catalog: ConnectorRouterApp[];
    /**
     * What the form holds already: picking an app it has starts from its
     * current accounts, and the choice replaces them.
     */
    picks: RouterPick[];
    /**
     * Opens on this app (changing one already in the form).
     */
    connector_id?: number;
    onPick: (pick: RouterPick) => void;
    onCancel: () => void;
};

/**
 * Adds one app to a router, or changes the accounts of one it holds: pick
 * the app, then every account (whoever runs the bot uses what they reach,
 * as for an app given directly) or particular accounts (which then reach
 * every run the router reaches, acting as their owners).
 */
export default function ConnectorRouterPickModal({ catalog, picks, connector_id: start, onPick, onCancel }: Props) {
    const startPick = (id: number) => picks.find((pick) => pick.connector_id == id);
    const [connector_id, setConnectorId] = useState(start || 0);
    const [all, setAll] = useState(start ? !startPick(start)?.account_ids.length : true);
    const [account_ids, setAccountIds] = useState<number[]>(start ? startPick(start)?.account_ids || [] : []);
    const [error, setError] = useState<string>();
    const app = catalog.find((entry) => entry.id == connector_id);

    const chooseApp = (id: number) => {
        const held = startPick(id);

        setConnectorId(id);
        setAll(!held?.account_ids.length);
        setAccountIds(held?.account_ids || []);
        setError(undefined);
    };

    const submit = () => {
        if (!app) {
            setError("Pick an app.");
            return;
        }

        if (!all && !account_ids.length) {
            setError("Pick at least one account, or every account.");
            return;
        }

        onPick({ connector_id: app.id, account_ids: all ? [] : account_ids });
    };

    return (
        <AddModalShell
            open
            setOpen={(next) => !next && onCancel()}
            title={start ? `${app?.name || "App"} in this router` : "Add an app"}
            description="Pick an app, then every account or particular ones. Particular accounts reach every run the router reaches, acting as whoever connected them."
        >
            <Form className="w-full gap-4! items-stretch pt-4" onSubmit={submit}>
                {start ? null : (
                    <SearchSelect
                        id="router-pick-app"
                        title="App"
                        label="App"
                        showLabel
                        placeholder="Pick an app"
                        options={catalog.map((entry) => ({
                            value: String(entry.id),
                            title: picks.some((pick) => pick.connector_id == entry.id)
                                ? `${entry.name} (in this router)`
                                : entry.name,
                        }))}
                        defaultValues={connector_id ? [String(connector_id)] : []}
                        info={
                            catalog.length
                                ? "Only apps somebody has connected an account for."
                                : "No app of this connection has a connected account yet: connect one on the Apps tab first."
                        }
                        changeHandler={(value) => chooseApp(Number(Array.isArray(value) ? value[0] : value) || 0)}
                    />
                )}

                {app ? (
                    <Stack className="w-full gap-2! items-stretch">
                        <Span className="text-xs leading-4 font-bold text-ink">Accounts</Span>
                        <Checkbox
                            title="Every account"
                            label="Every account: each run uses the accounts it reaches, as for an app given directly"
                            checked={all}
                            clickDispatchHandler={setAll}
                        />
                        {all ? null : app.account_list.length ? (
                            app.account_list.map((account) => (
                                <ConnectorRouterAccountCheck
                                    key={account.id}
                                    account={account}
                                    checked={account_ids.includes(account.id)}
                                    onChange={(checked) =>
                                        setAccountIds((ids) =>
                                            checked ? [...ids, account.id] : ids.filter((id) => id != account.id),
                                        )
                                    }
                                />
                            ))
                        ) : (
                            <Span className="text-xs leading-4 text-ink-secondary">
                                {app.name} has no connected account to pick.
                            </Span>
                        )}
                    </Stack>
                ) : null}

                <AddFormActions
                    submit_label={start ? "Done" : "Add"}
                    loading={false}
                    error={error}
                    onCancel={onCancel}
                />
            </Form>
        </AddModalShell>
    );
}
