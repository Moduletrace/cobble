import { describe, expect, test } from "bun:test";
import createGraphicTool from "./create-graphic-tool";

/**
 * `create_graphic` is the tool a bot draws with. It was almost never
 * used: nothing said when a picture was the better answer, so a bot
 * drew one only when the user asked. The description is what the model
 * reads at the moment it decides, so it carries the cases and the tilt
 * itself, and it says how to draw without losing the message.
 */
describe("createGraphicTool", () => {
    const tool = createGraphicTool({ bot_id: 1, user_id: 2 });

    test("tells the model to reach for it without being asked", () => {
        expect(tool.description).toContain("Reach for it yourself");
        expect(tool.description).toContain("whether or not the user asked for one");
    });

    test("says a turn that calls a tool and writes the message sends nothing", () => {
        expect(tool.description).toContain("a turn that calls a tool and writes the message sends nothing");
    });

    test("says the graphic shows even when the ref is left out", () => {
        expect(tool.description).toContain("the app puts it under your message if you leave it out");
    });

    test("takes a title and a document", () => {
        expect(tool.schema?.safeParse({ title: "Q3 revenue by region", html: "<p>hi</p>" }).success).toBe(true);
        expect(tool.schema?.safeParse({ title: "", html: "<p>hi</p>" }).success).toBe(false);
        expect(tool.schema?.safeParse({ title: "Q3 revenue" }).success).toBe(false);
    });
});
