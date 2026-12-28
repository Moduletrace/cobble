export type SystemPromptLayer = {
    title: string;
    /**
     * The layer word for word, its own heading included.
     */
    text: string;
};

/**
 * How each layer `composeBotPrompt` writes begins, in the order it writes
 * them. The sentence after the heading is matched too where there is one, so
 * a bot whose own instructions hold a "# Memory" heading isn't cut there.
 * `system-prompt-layers.test.ts` holds these to what it really writes.
 */
const PromptLayers: { start: RegExp; title: (name: string) => string }[] = [
    { start: /^# Install-wide instructions$/m, title: () => "Install-wide instructions" },
    { start: /^# Who you're working for\n\nYou're working for /m, title: () => "The user" },
    {
        start: /^# Workspace: (.*)\n\nYou're working in the workspace "/m,
        title: (name) => `Workspace: ${name}`,
    },
    { start: /^# Your instructions in (.*)$/m, title: (name) => `Bot's instructions in ${name}` },
    {
        start: /^# The user's role in (.*)\n\nWho the user you're working for is/m,
        title: (name) => `The user's role in ${name}`,
    },
    { start: /^# Memory\n\nYour own notes: they shape/m, title: () => "Core memory" },
    { start: /^# Memory about the user\n\nWhat you've learned/m, title: () => "Memory about the user" },
    {
        start: /^# Memory in (.*)\n\nYour own notes for this workspace/m,
        title: (name) => `Workspace memory: ${name}`,
    },
];

/**
 * Where the bot's own prompt ends and what the app adds to a run begins.
 */
const AppStart = /^# When you are blocked$/m;

/**
 * How the parts of what the app adds that aren't rules begin: what this
 * conversation brought, and what the bot has there. Notes under one title
 * share a layer. A null title is a rule with no heading of its own, which
 * would otherwise read as the end of the note before it.
 */
const AppLayers: { start: RegExp; title: string | null }[] = [
    { start: /^# Earlier in this conversation$/, title: "Earlier in this conversation" },
    { start: /^# This conversation is about one task$/, title: "This conversation's task" },
    { start: /^# Your open tasks$/, title: "Open tasks" },
    { start: /^# (Your plan\b.*|The plan in this conversation|A paused plan)$/, title: "Plan" },
    { start: /^# From your knowledgebases$/, title: "Knowledgebase passages" },
    { start: /^# (Your files|Files already made for this|Where the files this brief names stand)$/, title: "Files" },
    { start: /^# (Your computers|Files on the computer)$/, title: "Computers" },
    { start: /^You're working on the computer "/, title: "Computers" },
    { start: /^You have no computer for this task\b/, title: "Computers" },
    { start: /^search_computers runs a read-only command/, title: "Computers" },
    { start: /^# Your envs$/, title: "Envs" },
    { start: /^Environment variables set on this computer/, title: "Envs" },
    { start: /^# The user's browsers$/, title: "Browsers" },
    { start: /^# Skills$/, title: "Skills" },
    { start: /^# Knowledgebases$/, title: "Knowledgebases" },
    { start: /^# Connectors$/, title: "Connectors" },
    { start: /^# Recently added to you$/, title: "MCP servers and tools" },
    { start: /^These MCP servers were set up for you/, title: "MCP servers and tools" },
    { start: /^Tools you can load: /, title: "Tools it can load" },
    {
        start: /^# (Leading .*|Your runs open in this conversation|Your background processes|A background process reported back|Your recent requests to the crew|Approved requests from the crew)$/,
        title: "Crew and open work",
    },
    { start: /^In this workspace, \[bot:.* out work: /, title: "Crew and open work" },
    { start: /^This run has (no step limit|at most )/, title: "This run" },
    { start: /^Now: /, title: "This run" },
    { start: /^If this brief asked you to record something/, title: null },
    { start: /^(As the coordinator, hand work|You have no worker bots yet)/, title: null },
];

/**
 * A system prompt as the layers it was put together from: the bot's
 * instructions, the user, the workspace, each memory, what the conversation
 * brought, what the bot has there, and the app's own rules last. A prompt the app didn't compose for
 * a bot (a helper's) is one layer.
 */
export default function systemPromptLayers({ text }: { text: string }): SystemPromptLayer[] {
    const app_at = text.search(AppStart);
    const prompt = app_at < 0 ? text : text.slice(0, app_at);
    const cuts: { at: number; title: string }[] = [];
    let from = 0;

    for (const { start, title } of PromptLayers) {
        const match = start.exec(prompt.slice(from));

        if (!match) continue;

        const at = from + match.index;

        cuts.push({ at, title: title(match[1] || "") });
        from = at + match[0].length;
    }

    if (app_at < 0 && !cuts.length) return [{ title: "System prompt", text }];

    const layers = [{ at: 0, title: "Bot's instructions" }, ...cuts].map(({ at, title }, index) => ({
        title,
        text: prompt.slice(at, cuts[index]?.at).trim(),
    }));

    return [...layers, ...appLayers({ text: app_at < 0 ? "" : text.slice(app_at) })].filter((layer) => layer.text);
}

/**
 * What the app added, its rules gathered into one layer. Only the start of
 * a paragraph can start a layer, and nothing inside a code fence (a quoted
 * passage) does. A heading `AppLayers` doesn't know is a rule.
 */
function appLayers({ text }: { text: string }): SystemPromptLayer[] {
    const rules: string[] = [];
    const layers = new Map<string, string[]>();
    let current = rules;
    let fence = "";
    let after_blank = true;

    for (const line of text.split("\n")) {
        const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];

        if (marker && !fence) fence = marker;
        else if (marker && marker.startsWith(fence)) fence = "";

        if (!fence && after_blank) {
            const known = AppLayers.find((layer) => layer.start.test(line));

            if (known?.title) {
                current = layers.get(known.title) || [];
                layers.set(known.title, current);
            } else if (known || line.startsWith("# ")) {
                current = rules;
            }
        }

        after_blank = !line.trim();
        current.push(line);
    }

    return [
        ...[...layers].map(([title, lines]) => ({ title, text: lines.join("\n").trim() })),
        { title: "App rules", text: rules.join("\n").trim() },
    ];
}
