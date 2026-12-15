import { describe, expect, test } from "bun:test";
import type { SkillRecord } from "@/src/types";
import openBotSkills from "./open-bot-skills";

const shown_chars = 30000;

function skill(overrides: Partial<SkillRecord> & { slug: string }): SkillRecord {
    return {
        id: 1,
        name: overrides.slug,
        description: `When ${overrides.slug} applies.`,
        body: `${overrides.slug} body`,
        all_bots: false,
        enabled: true,
        updated_at: null,
        ...overrides,
    };
}

describe("openBotSkills", () => {
    test("no skills means no tool and no note", () => {
        expect(openBotSkills({ skills: [], shown_chars })).toEqual({ tools: [], note: "" });
    });

    test("a disabled skill is left out entirely", () => {
        const opened = openBotSkills({ skills: [skill({ slug: "seo", enabled: false })], shown_chars });

        expect(opened.tools).toHaveLength(0);
        expect(opened.note).toBe("");
    });

    test("one tool, named load_skill, whose description lists the slugs", () => {
        const opened = openBotSkills({ skills: [skill({ slug: "seo" }), skill({ slug: "inbox", id: 2 })], shown_chars });

        expect(opened.tools).toHaveLength(1);
        expect(opened.tools[0]!.name).toBe("load_skill");
        expect(opened.tools[0]!.description).toContain("- seo:");
        expect(opened.tools[0]!.description).toContain("- inbox:");
        expect(opened.note).toContain("# Skills");
    });

    test("a built-in that took the name wins", () => {
        expect(openBotSkills({ skills: [skill({ slug: "seo" })], taken: ["load_skill"], shown_chars })).toEqual({
            tools: [],
            note: "",
        });
    });

    test("the tool returns the body of the slug it's given", async () => {
        const opened = openBotSkills({ skills: [skill({ slug: "seo", body: "1. Pull rankings" })], shown_chars });
        const output = (await opened.tools[0]!.run!({ args: { slug: "seo" }, signal: AbortSignal.timeout(1000) })) as string;

        expect(output).toBe("1. Pull rankings");
    });

    test("an unknown slug fails with the slugs it does have", async () => {
        const opened = openBotSkills({ skills: [skill({ slug: "seo" })], shown_chars });

        await expect(opened.tools[0]!.run!({ args: { slug: "nope" }, signal: AbortSignal.timeout(1000) })).rejects.toThrow(
            /no skill called "nope".*seo/,
        );
    });

    test("a long body is cut at the limit and says so", async () => {
        const opened = openBotSkills({
            skills: [skill({ slug: "seo", body: "x".repeat(shown_chars + 500) })],
            shown_chars,
        });
        const output = (await opened.tools[0]!.run!({ args: { slug: "seo" }, signal: AbortSignal.timeout(1000) })) as string;

        expect(output).toContain("Cut at");
        expect(output.length).toBeLessThan(shown_chars + 200);
    });

    test("the cut follows the install's limit", async () => {
        const opened = openBotSkills({ skills: [skill({ slug: "seo", body: "x".repeat(1500) })], shown_chars: 1000 });
        const output = (await opened.tools[0]!.run!({ args: { slug: "seo" }, signal: AbortSignal.timeout(1000) })) as string;

        expect(output).toContain("Cut at 1000 characters");
    });

    test("an empty body says it is empty rather than returning nothing", async () => {
        const opened = openBotSkills({ skills: [skill({ slug: "seo", body: "" })], shown_chars });
        const output = (await opened.tools[0]!.run!({ args: { slug: "seo" }, signal: AbortSignal.timeout(1000) })) as string;

        expect(output).toContain("is empty");
    });

    test("lists the newest first, each with the day it reached the bot", () => {
        const opened = openBotSkills({
            skills: [
                skill({ slug: "old", id: 1, added_at: Date.UTC(2026, 0, 2, 12) }),
                skill({ slug: "gsap", id: 2, added_at: Date.UTC(2026, 11, 14, 12) }),
                skill({ slug: "undated", id: 3 }),
            ],
            shown_chars,
        });
        const description = opened.tools[0]!.description;

        expect(description.indexOf("- gsap (added Dec 14, 2026):")).toBeGreaterThan(-1);
        expect(description.indexOf("- gsap")).toBeLessThan(description.indexOf("- old (added Jan 2, 2026):"));
        expect(description.indexOf("- old")).toBeLessThan(description.indexOf("- undated:"));
    });
});

