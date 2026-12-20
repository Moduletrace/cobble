import { describe, expect, test } from "bun:test";
import namedOtherComputers from "./named-other-computers";

const computers = [
    { id: 1, name: "Main computer" },
    { id: 3, name: "Tben Debian" },
];

describe("namedOtherComputers", () => {
    test("finds another computer named in the brief", () => {
        const found = namedOtherComputers({ computers, computer_id: 1, text: "Check the browser on Tben Debian" });
        expect(found.map((c) => c.id)).toEqual([3]);
    });

    test("finds it by id", () => {
        expect(namedOtherComputers({ computers, computer_id: 1, text: "Run on computer 3" })).toHaveLength(1);
    });

    test("ignores the target itself and unnamed computers", () => {
        expect(namedOtherComputers({ computers, computer_id: 3, text: "Check Tben Debian" })).toHaveLength(0);
        expect(namedOtherComputers({ computers, computer_id: 1, text: "Check the browser" })).toHaveLength(0);
    });
});
