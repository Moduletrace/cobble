import { describe, expect, test } from "bun:test";
import shellSplit from "./shell-split";

describe("shellSplit", () => {
    test("splits on whitespace", () => {
        expect(shellSplit({ text: "  redis-server   --appendonly yes " })).toEqual(["redis-server", "--appendonly", "yes"]);
    });

    test("keeps quoted words whole", () => {
        expect(shellSplit({ text: `sh -c 'echo "hi there"; sleep 1'` })).toEqual(["sh", "-c", `echo "hi there"; sleep 1`]);
        expect(shellSplit({ text: `echo "a \\"b\\" \\$HOME"` })).toEqual(["echo", `a "b" $HOME`]);
        expect(shellSplit({ text: `echo ''` })).toEqual(["echo", ""]);
        expect(shellSplit({ text: `a\\ b` })).toEqual(["a b"]);
    });

    test("refuses an unclosed quote", () => {
        expect(() => shellSplit({ text: `echo 'oops` })).toThrow();
    });
});
