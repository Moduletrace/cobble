import { describe, expect, test } from "bun:test";
import canLimitWorkspaceUserBots from "./can-limit-workspace-user-bots";

const types = (...user_types: string[]) => user_types.map((user_type) => ({ user_type }));

describe("canLimitWorkspaceUserBots", () => {
    test("crew managers limit a member's bots", () => {
        expect(canLimitWorkspaceUserBots({ actor_user_types: types("super_admin"), target_user_types: types("member") })).toBe(true);
        expect(canLimitWorkspaceUserBots({ actor_user_types: types("admin"), target_user_types: types("member") })).toBe(true);
    });

    test("a member limits nobody, themselves included", () => {
        expect(canLimitWorkspaceUserBots({ actor_user_types: types("member"), target_user_types: types("member") })).toBe(false);
    });

    test("admins and the super admin are never limited", () => {
        expect(canLimitWorkspaceUserBots({ actor_user_types: types("super_admin"), target_user_types: types("admin") })).toBe(false);
        expect(canLimitWorkspaceUserBots({ actor_user_types: types("super_admin"), target_user_types: types("super_admin") })).toBe(false);
    });
});
