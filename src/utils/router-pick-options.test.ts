import { describe, expect, test } from "bun:test";
import type { ConnectorRouterApp } from "@/src/types";
import { routerAppCatalog, routerPicksFromApps, setRouterPick } from "./router-pick-options";

const account = (id: number, label: string, status = "connected") => ({
    id,
    connector_id: 1,
    label,
    owner_name: "Ben",
    status,
});

const gmail: ConnectorRouterApp = {
    id: 1,
    name: "Gmail",
    slug: "gmail",
    logo: "",
    accounts: 2,
    all_accounts: true,
    account_list: [account(10, "Work"), account(11, "Personal")],
};

describe("router picks", () => {
    test("a router's apps read back as picks: whole apps with no accounts", () => {
        const picked = { ...gmail, all_accounts: false, account_list: [account(11, "Personal")] };

        expect(routerPicksFromApps({ apps: [gmail] })).toEqual([{ connector_id: 1, account_ids: [] }]);
        expect(routerPicksFromApps({ apps: [picked] })).toEqual([{ connector_id: 1, account_ids: [11] }]);
    });

    test("setting an app already held replaces it in place", () => {
        const picks = [
            { connector_id: 1, account_ids: [] },
            { connector_id: 2, account_ids: [] },
        ];

        expect(setRouterPick({ picks, pick: { connector_id: 1, account_ids: [10, 10] } })).toEqual([
            { connector_id: 1, account_ids: [10] },
            { connector_id: 2, account_ids: [] },
        ]);
        expect(setRouterPick({ picks, pick: { connector_id: 3, account_ids: [] } })).toHaveLength(3);
    });

    test("a held account that lapsed stays in the catalog", () => {
        const held = { ...gmail, all_accounts: false, account_list: [account(12, "Old", "expired")] };
        const [app] = routerAppCatalog({ choices: [gmail], held: [held] });

        expect(app?.account_list.map((entry) => entry.id)).toEqual([10, 11, 12]);
    });
});
