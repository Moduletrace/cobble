import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { BotQuestionItemsSchema } from "./bot-question-schema";

const question = { question: "How should the prompt handle the legs?", kind: "single" };

describe("BotQuestionItemsSchema", () => {
    test("takes options as plain strings", () => {
        const parsed = BotQuestionItemsSchema.parse([{ ...question, options: ["Crop them", "Keep them"] }]);

        expect(parsed[0]!.options).toEqual(["Crop them", "Keep them"]);
    });

    test("reads an option written as an object by its label (job 694, first try)", () => {
        const parsed = BotQuestionItemsSchema.parse([
            {
                ...question,
                options: [
                    { label: "Crop them", description: "Removes the contradiction." },
                    { text: "Keep them" },
                ],
            },
        ]);

        expect(parsed[0]!.options).toEqual(["Crop them", "Keep them"]);
    });

    test("reads questions passed as a JSON string of the array (job 694, second try)", () => {
        const text = `\n${JSON.stringify([{ ...question, options: ["Crop them", "Keep them"] }])}\n`;

        expect(BotQuestionItemsSchema.parse(text)[0]!.options).toEqual(["Crop them", "Keep them"]);
    });

    test("still refuses what it can't read", () => {
        expect(BotQuestionItemsSchema.safeParse("not json").success).toBe(false);
        expect(BotQuestionItemsSchema.safeParse([{ ...question, options: [{ description: "no label" }, "Keep"] }]).success).toBe(false);
        expect(BotQuestionItemsSchema.safeParse([{ ...question, options: ["Same", "same"] }]).success).toBe(false);
    });

    test("the model is still shown options as plain strings", () => {
        const schema = z.toJSONSchema(z.object({ questions: BotQuestionItemsSchema }), { target: "draft-7", io: "input" }) as {
            properties: { questions: { type: string; items: { properties: { options: { items: { type: string } } } } } };
        };

        expect(schema.properties.questions.type).toBe("array");
        expect(schema.properties.questions.items.properties.options.items.type).toBe("string");
    });
});
