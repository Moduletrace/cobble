import { describe, expect, test } from "bun:test";
import missingRequiredArgs from "./missing-required-args";

describe("missingRequiredArgs", () => {
    const schema = { type: "object", properties: { to: {}, subject: {}, body: {} }, required: ["to", "subject"] };

    test("names each required argument a call left out or left empty", () => {
        expect(missingRequiredArgs({ schema, args: { to: "a@b.c" } })).toEqual(["subject"]);
        expect(missingRequiredArgs({ schema, args: { to: "", subject: null } })).toEqual(["to", "subject"]);
    });

    test("is satisfied by every required argument, and by a schema with none", () => {
        expect(missingRequiredArgs({ schema, args: { to: "a@b.c", subject: "Hi" } })).toEqual([]);
        expect(missingRequiredArgs({ schema: { type: "object" }, args: {} })).toEqual([]);
    });

    test("a false or zero value counts as given", () => {
        expect(missingRequiredArgs({ schema: { required: ["flag", "count"] }, args: { flag: false, count: 0 } })).toEqual([]);
    });
});
