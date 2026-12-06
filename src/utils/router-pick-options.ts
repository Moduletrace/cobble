import type { ConnectorRouterApp } from "@/src/types";

/**
 * One app a router form holds: no accounts means every account a run
 * reaches for it.
 */
export type RouterPick = { connector_id: number; account_ids: number[] };

/**
 * Every app the router form can name: the connection's connected apps,
 * then the ones the router already holds that are no longer among them,
 * each with every account it can show (a held account that lapsed stays, so
 * saving never drops it unseen).
 */
export function routerAppCatalog({
    choices,
    held = [],
}: {
    choices: ConnectorRouterApp[];
    held?: ConnectorRouterApp[];
}): ConnectorRouterApp[] {
    const apps = [...choices, ...held.filter((app) => !choices.some((choice) => choice.id == app.id))];

    return apps.map((app) => {
        const extra = (held.find((entry) => entry.id == app.id)?.account_list || []).filter(
            (account) => !app.account_list.some((known) => known.id == account.id),
        );

        return { ...app, account_list: [...app.account_list, ...extra] };
    });
}

/**
 * What a router holds, as the form's picks.
 */
export function routerPicksFromApps({ apps }: { apps: ConnectorRouterApp[] }): RouterPick[] {
    return apps.map((app) => ({
        connector_id: app.id,
        account_ids: app.all_accounts ? [] : app.account_list.map((account) => account.id),
    }));
}

/**
 * The form's picks with one app set: an app already there is replaced by
 * what was just chosen for it, keeping its place.
 */
export function setRouterPick({ picks, pick }: { picks: RouterPick[]; pick: RouterPick }): RouterPick[] {
    const next = { connector_id: pick.connector_id, account_ids: [...new Set(pick.account_ids)] };

    return picks.some((entry) => entry.connector_id == pick.connector_id)
        ? picks.map((entry) => (entry.connector_id == pick.connector_id ? next : entry))
        : [...picks, next];
}
