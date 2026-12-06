import { describe, expect, test } from "bun:test";
import botConnectorRoutersSql from "./bot-connector-routers-sql";

describe("botConnectorRoutersSql", () => {
    test("a workspace run reaches the workspace's routers and the user's own on the bot", () => {
        const { sql, values } = botConnectorRoutersSql({ bot_id: 3, user_id: 7, workspace_id: 9 });

        expect(sql).toContain("workspace_connector_routers");
        expect(values).toEqual([9, 3, 7]);
    });

    test("outside a workspace there is no workspace clause", () => {
        const { sql, values } = botConnectorRoutersSql({ bot_id: 3, user_id: 7 });

        expect(sql).not.toContain("workspace_connector_routers");
        expect(values).toEqual([3, 7]);
    });
});
