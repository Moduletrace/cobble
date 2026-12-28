import { describe, expect, test } from "bun:test";
import composeBrowsersNote from "@/src/bots-queue/compose-browsers-note";
import composeComputersNote from "@/src/bots-queue/compose-computers-note";
import composeEnvsNote from "@/src/bots-queue/compose-envs-note";
import {
    botFilesNote,
    ConnectorsNote,
    CoordinatorSoloNote,
    KnowledgebasesNote,
    openRunsNote,
    PreviousSessionNote,
    recentExtensionsNote,
    SecretsNote,
    SkillsNote,
    TasksNote,
    workspaceAdminsLine,
} from "@/src/data/harness-prompts";
import deferredToolsNote from "@/src/harness/text/deferred-tools-note";
import composeBotPrompt from "@/src/utils/compose-bot-prompt";
import systemPromptLayers from "./system-prompt-layers";

const prompt = composeBotPrompt({
    bot: { id: 7, name: "Scout", kind: "worker" },
    system_prompt: "# Role\n\nFind things.\n\n# Memory\n\nKeep notes.",
    appendix: "Be kind.",
    user_name: "Ada",
    memory: "- Cite sources.",
    user_memory: "- Prefers short replies.",
    workspace: { name: "Launch", description: "The spring launch.", system_prompt: "Ship by Friday." },
    workspace_bot: { system_prompt: "Own the changelog.", memory: "- Marketing signs off." },
    user_role: "Runs marketing.",
});

describe("systemPromptLayers", () => {
    test("cuts what composeBotPrompt writes into its layers", () => {
        const layers = systemPromptLayers({ text: prompt });

        expect(layers.map((layer) => layer.title)).toEqual([
            "Bot's instructions",
            "Install-wide instructions",
            "The user",
            "Workspace: Launch",
            "Bot's instructions in Launch",
            "The user's role in Launch",
            "Core memory",
            "Memory about the user",
            "Workspace memory: Launch",
            "App rules",
        ]);

        const text = (title: string) => layers.find((layer) => layer.title == title)?.text;

        expect(text("Bot's instructions")).toContain("Keep notes.");
        expect(text("Core memory")).toEndWith("- Cite sources.");
        expect(text("Memory about the user")).toEndWith("- Prefers short replies.");
        expect(text("Workspace memory: Launch")).toEndWith("- Marketing signs off.");
        expect(layers.map((layer) => layer.text).join("\n\n")).toBe(prompt);
    });

    test("leaves out the layers a run doesn't have", () => {
        const text = composeBotPrompt({ bot: { id: 7, name: "Scout" }, user_memory: "- Likes tea." });

        expect(systemPromptLayers({ text }).map((layer) => layer.title)).toEqual([
            "Bot's instructions",
            "Memory about the user",
            "App rules",
        ]);
    });

    test("sets what the conversation brought apart from the app's rules", () => {
        const layers = systemPromptLayers({
            text: [prompt, TasksNote, `${PreviousSessionNote}\n\nThey picked a name.`, SecretsNote].join("\n\n"),
        });
        const earlier = layers.find((layer) => layer.title == "Earlier in this conversation");
        const rules = layers.at(-1);

        expect(earlier?.text).toEndWith("They picked a name.");
        expect(rules?.title).toBe("App rules");
        expect(rules?.text).toContain(TasksNote.trim());
        expect(rules?.text).toContain(SecretsNote.trim());
    });

    test("gives what the bot has there its own layers, apart from the rules", () => {
        const notes: [string, string][] = [
            ["Files", botFilesNote({ bot_id: 7 })],
            ["App rules", SecretsNote],
            ["Envs", composeEnvsNote({ on_computer: [{ key: "API_KEY", description: "" }], tools_only: [], has_computer: true })],
            ["Computers", composeComputersNote({ computers: [] })],
            [
                "Browsers",
                composeBrowsersNote({
                    browsers: [{ name: "Laptop", slug: "laptop", is_default: true }],
                    run_kind: "routine",
                }),
            ],
            ["App rules", CoordinatorSoloNote],
            ["Crew and open work", workspaceAdminsLine({ admins: [{ id: 3 }] })],
            ["Crew and open work", openRunsNote({ runs: [{ id: 9, title: "Crawl", status: "pending" }] })],
            ["Skills", SkillsNote],
            ["Knowledgebases", KnowledgebasesNote],
            ["MCP servers and tools", recentExtensionsNote({ lines: ["- GitHub"] })],
            ["Connectors", ConnectorsNote({ lines: ["gmail"] })],
            ["This run", "Now: Mon, 28 Dec 2026 10:00:00 GMT."],
            [
                "Tools it can load",
                deferredToolsNote({ tools: [{ name: "a__b", description: "Does it." } as never] }),
            ],
        ];
        const layers = systemPromptLayers({ text: [prompt, ...notes.map(([, note]) => note)].join("\n\n") });

        for (const [title, note] of notes) {
            expect(note.trim()).not.toBe("");
            expect(layers.filter((layer) => layer.text.includes(note.trim())).map((layer) => layer.title)).toEqual([
                title,
            ]);
        }

        expect(layers.at(-1)?.title).toBe("App rules");
    });

    /**
     * A task run writes these in place, so its source is what's checked.
     */
    test("knows the lines a task run writes with no heading", async () => {
        const source = await Bun.file(`${process.cwd()}/src/bots-queue/run-bot-task.ts`).text();
        const lines: [string, string][] = [
            [`You're working on the computer "`, "Computers"],
            ["You have no computer for this task", "Computers"],
            ["search_computers runs a read-only command", "Computers"],
            ["Environment variables set on this computer", "Envs"],
            ["This run has no step limit", "This run"],
            ["This run has at most ", "This run"],
            ["If this brief asked you to record something", "App rules"],
        ];

        for (const [line, title] of lines) {
            expect(source).toContain(`\`${line}`);

            const layers = systemPromptLayers({ text: `${prompt}\n\n${SkillsNote}\n\n${line} and so on.` });

            expect(layers.find((layer) => layer.text.includes(line))?.title).toBe(title);
        }
    });

    test("a heading in a code fence starts no layer", () => {
        const layers = systemPromptLayers({
            text: `${prompt}\n\n# From your knowledgebases\n\n\`\`\`\n# Your open tasks\n\`\`\``,
        });

        expect(layers.some((layer) => layer.title == "Open tasks")).toBe(false);
    });

    test("a helper's prompt stays whole", () => {
        expect(systemPromptLayers({ text: "# Task\n\nName this." })).toEqual([
            { title: "System prompt", text: "# Task\n\nName this." },
        ]);
    });
});
