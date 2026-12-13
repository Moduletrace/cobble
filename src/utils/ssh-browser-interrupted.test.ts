import { describe, expect, test } from "bun:test";
import { AppData } from "@/src/data/app-data";
import sshBrowserInterrupted from "./ssh-browser-interrupted";

describe("sshBrowserInterrupted", () => {
    test("an install still within its time is not interrupted", () => {
        expect(sshBrowserInterrupted({ state: "installing", checked_at: 1_000, now: 2_000 })).toBe(false);
    });

    test("an install past its longest time is", () => {
        const now = 10 * AppData.SshBrowserInstallTimeoutMs;
        expect(sshBrowserInterrupted({ state: "installing", checked_at: 0, now })).toBe(true);
    });

    test("only an install can be", () => {
        expect(sshBrowserInterrupted({ state: "ready", checked_at: 0, now: Number.MAX_SAFE_INTEGER })).toBe(false);
    });
});
