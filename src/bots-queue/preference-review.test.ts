import { expect, test } from "bun:test";
import preferenceReview from "./preference-review";

const correction = {
    id: 2240,
    author: "user" as const,
    text: "That still looks nothing like him. Btw, whenever you're asked for the full character card, add the full face profiles as well.",
};

test("a standing correction needs a verified user memory save before acknowledging it", () => {
    const check = preferenceReview();
    check.read([correction]);
    expect(check.review("Your new rule, noted.")).toContain("update_memory");
    expect(check.review("Noted.")).toContain('scope "user"');
    expect(check.review("I couldn't save this preference.")).toBeNull();
    check.onUserMemorySaved();
    expect(check.review("Noted.")).toBeNull();
    check.read([{ ...correction, id: 2241, text: "Always include face cards." }]);
    expect(check.review("Done.")).toContain("update_memory");
});

test("crew messages, answered instructions and one-off requests don't prompt a memory save", () => {
    const check = preferenceReview();
    check.read([correction], 2240);
    check.read([{ ...correction, from_ask_id: 1 }, { ...correction, text: "Give me the face cards." }]);
    expect(check.review("Noted.")).toBeNull();
});
