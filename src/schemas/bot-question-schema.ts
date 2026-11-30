import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import { BotQuestionKinds } from "@/src/dict/bot-question-dict";

/**
 * An option written as `{ label, description }` (or `text`/`value`), the
 * shape models reach for, is its label. Refused as "expected string", the
 * card took job 694 three turns to put up.
 */
function optionLabel(value: unknown) {
    if (!value || typeof value != "object" || Array.isArray(value)) return value;

    const option = value as Record<string, unknown>;
    const label = option.label ?? option.text ?? option.value;

    return typeof label == "string" ? label : value;
}

/**
 * Questions passed as a JSON string of the array (job 694's second try) are
 * read as that array. Anything else is left for the schema to refuse.
 */
function questionsArray(value: unknown) {
    if (typeof value != "string") return value;

    try {
        const parsed = JSON.parse(value.trim());

        return Array.isArray(parsed) ? parsed : value;
    } catch {
        return value;
    }
}

/**
 * One question as a bot writes it (`ask_user`) and as it's stored.
 */
export const BotQuestionItemSchema = z.object({
    question: z.string().trim().min(3, "Write the question").max(300).describe("The question, e.g. \"Which environment should I deploy to?\""),
    kind: z
        .enum(BotQuestionKinds)
        .describe("single: the user picks exactly one option (radios). multiple: any number, at least one (checkboxes)."),
    options: z.preprocess(
        (value) => (Array.isArray(value) ? value.map(optionLabel) : value),
        z
            .array(z.string().trim().min(1).max(200))
            .min(2, "Give at least two options")
            .max(AppData.BotQuestionMaxOptions, `Give at most ${AppData.BotQuestionMaxOptions} options`)
            .refine((options) => new Set(options.map((option) => option.toLowerCase())).size == options.length, "Options must differ")
            .describe("The answers to choose from, each a plain string, short and distinct"),
    ),
    allow_other: z
        .boolean()
        .optional()
        .describe("Let the user type an answer of their own besides the options. Set it unless the options cover every case."),
});

export const BotQuestionItemsSchema = z.preprocess(
    questionsArray,
    z
        .array(BotQuestionItemSchema)
        .min(1, "Ask at least one question")
        .max(AppData.BotQuestionMaxQuestions, `Ask at most ${AppData.BotQuestionMaxQuestions} questions at once`),
);

export const BotQuestionIdSchema = z.object({
    question_id: z.coerce.number().int().positive("Pick the questions"),
});

export const AnswerBotQuestionSchema = z.object({
    question_id: z.coerce.number().int().positive("Pick the questions"),
    answers: z
        .array(
            z.object({
                choices: z.array(z.number().int().min(0)).max(AppData.BotQuestionMaxOptions),
                other: z.string().max(AppData.BotQuestionOtherMaxChars, `Keep answers under ${AppData.BotQuestionOtherMaxChars} characters`).optional(),
            }),
        )
        .max(AppData.BotQuestionMaxQuestions),
});

export type BotQuestionIdRequest = z.infer<typeof BotQuestionIdSchema>;
export type AnswerBotQuestionRequest = z.infer<typeof AnswerBotQuestionSchema>;
