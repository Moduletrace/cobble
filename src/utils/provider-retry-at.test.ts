import { describe, expect, test } from "bun:test";
import providerRetryAt from "./provider-retry-at";

describe("providerRetryAt", () => {
    test("caps a far reset at the model rest", () => {
        expect(providerRetryAt({ retry_at: 9 * 86_400_000, rest_ms: 30_000, now: 0 })).toBe(30_000);
    });

    test("keeps a provider time sooner than the rest", () => {
        expect(providerRetryAt({ retry_at: 5_000, rest_ms: 30_000, now: 0 })).toBe(5_000);
    });

    test("follows the provider when the rest is unlimited", () => {
        expect(providerRetryAt({ retry_at: 86_400_000, rest_ms: Infinity, now: 0 })).toBe(86_400_000);
    });
});
