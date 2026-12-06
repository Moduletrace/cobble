import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import {
    ConnectorConnectToolName,
    ConnectorExecuteToolName,
    ConnectorGetToolSchemasToolName,
    ConnectorSearchToolsToolName,
} from "@/src/dict/connector-dict";
import type { ConnectorRecord } from "@/src/types";
import type { ConnectorRouterEntry } from "../../connectors/connector-router-entry";
import missingRequiredArgs from "../../connectors/missing-required-args";
import rankConnectorTools from "../../connectors/rank-connector-tools";
import resolveConnectorRouterEntry from "../../connectors/resolve-connector-router-entry";
import type { HarnessTool, HarnessToolImage, HarnessToolOutput } from "../../types";

type Params = {
    /**
     * Every tool of every connector account the run reaches, plus the tools
     * of apps offered without an account in a reply the user follows.
     */
    entries: ConnectorRouterEntry[];
    /**
     * Apps the run reaches with no working account, in a reply the user
     * follows: `connectors_connect` puts their connect card up.
     */
    connectable: { connector: ConnectorRecord; connect: () => Promise<string> }[];
};

/**
 * A model sends `arguments` as an object, and now and then as the JSON text
 * of one: both are taken, and the text is read in `readCallArguments`.
 */
const ArgumentsSchema = z.union([z.record(z.string(), z.unknown()), z.string()]);

const CallSchema = z.object({
    tool: z.string().trim().min(1).describe(`The tool's name exactly as connectors_search_tools gave it, e.g. gmail__GMAIL_SEND_EMAIL`),
    arguments: ArgumentsSchema.optional().describe(`The tool's arguments, as its schema (connectors_get_tool_schemas) describes them`),
});

type Call = z.infer<typeof CallSchema>;

/**
 * One `connectors_execute` takes `calls`; a single call written at the top
 * level (`tool`, `arguments`) is read as a list of one. Plain fields rather
 * than a transform, since the schema is sent to the provider as JSON schema.
 */
const ExecuteSchema = z.object({
    calls: z.array(CallSchema).min(1).max(AppData.ConnectorExecuteMaxCalls).optional(),
    tool: CallSchema.shape.tool.optional().describe(`A single call's tool, when you leave calls out`),
    arguments: CallSchema.shape.arguments,
});

type ExecuteArgs = z.infer<typeof ExecuteSchema>;

function readCallArguments({ value }: { value: Call["arguments"] }): Record<string, unknown> | string {
    if (value == null) return {};
    if (typeof value != "string") return value;

    try {
        const parsed = JSON.parse(value);

        if (parsed && typeof parsed == "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {}

    return `arguments must be a JSON object, not text.`;
}

function entryLabel({ entry }: { entry: ConnectorRouterEntry }) {
    if (!entry.account) return `${entry.connector.name} (no account connected yet)`;

    const owner = entry.owner_name ? `, ${entry.owner_name}'s account` : "";

    return `${entry.connector.name} (${entry.account.label}${owner})`;
}

function shortDescription({ text }: { text: string }) {
    const line = text.replace(/\s+/g, " ").trim();

    return line.length > AppData.ConnectorSearchDescriptionChars
        ? `${line.slice(0, AppData.ConnectorSearchDescriptionChars - 3).trimEnd()}...`
        : line;
}

function requiredText({ entry }: { entry: ConnectorRouterEntry }) {
    const required = missingRequiredArgs({ schema: entry.tool.input_schema, args: {} });

    return required.length ? ` Needs: ${required.join(", ")}.` : "";
}

/**
 * One run's connector router: a few tools of the app's own in place of every
 * provider tool, so a bot with ten apps pays for three tool definitions, not
 * eight hundred. The model searches what the apps can do, reads the schemas
 * of the tools that fit, and runs them; each run is one action against the
 * run's cap, through the same account session the direct tools use.
 */
export default function connectorRouterTools({ entries, connectable }: Params): HarnessTool[] {
    const apps = [...new Set(entries.map((entry) => entry.namespace))];

    const search: HarnessTool<{ query: string; app?: string; limit?: number }> = {
        name: ConnectorSearchToolsToolName,
        description: `Finds the tools of the user's connected apps (Gmail, Slack, GitHub, ...) that can do something, from a plain description ("send an email", "list open issues"). Costs no action. Then read the arguments of the ones that fit with ${ConnectorGetToolSchemasToolName} and run them with ${ConnectorExecuteToolName}. Apps and accounts: ${apps.join(", ")}.`,
        schema: z.object({
            query: z.string().trim().max(300).describe(`What you want to do, in plain words`),
            app: z
                .string()
                .trim()
                .optional()
                .describe(`Only this app or account, by its prefix (e.g. gmail or gmail-work) or its name`),
            limit: z.number().int().min(1).max(AppData.ConnectorSearchMaxResults).optional(),
        }),
        run: async ({ args }) => {
            const app = args.app?.toLowerCase();
            const scoped = app
                ? entries.filter(
                      (entry) =>
                          entry.namespace.toLowerCase() == app ||
                          entry.connector.slug.toLowerCase() == app ||
                          entry.connector.app.toLowerCase() == app ||
                          entry.connector.name.toLowerCase() == app,
                  )
                : entries;

            if (app && !scoped.length) {
                return `No connected app or account is called "${args.app}". These are: ${apps.join(", ")}.`;
            }

            const found = rankConnectorTools({
                tools: scoped.map((entry) => ({
                    ...entry,
                    tool: entry.tool.name,
                    app_name: entry.connector.name,
                    app_slug: entry.connector.slug,
                    description: entry.tool.description || "",
                    entry,
                })),
                query: args.query,
                limit: args.limit || AppData.ConnectorSearchDefaultResults,
            });

            if (!found.length) {
                return `No tool of ${app ? `"${args.app}"` : "the connected apps"} matches "${args.query}". Try other words (the action and the thing, e.g. "create issue"), or one app at a time. Apps and accounts: ${apps.join(", ")}.`;
            }

            const lines = found.map(
                ({ entry }) =>
                    `- ${entry.name}: ${entryLabel({ entry })}: ${shortDescription({ text: entry.tool.description || entry.tool.name })}${requiredText({ entry })}`,
            );

            return [
                `${found.length} tool${found.length == 1 ? "" : "s"} for "${args.query}", best first:`,
                ...lines,
                "",
                `Read a tool's arguments with ${ConnectorGetToolSchemasToolName} before you run it with ${ConnectorExecuteToolName}.`,
            ].join("\n");
        },
    };

    const schemas: HarnessTool<{ tools: string[] }> = {
        name: ConnectorGetToolSchemasToolName,
        description: `Reads what connector tools take: each one's full description and the JSON schema of its arguments. Costs no action. Name them as ${ConnectorSearchToolsToolName} gave them.`,
        schema: z.object({
            tools: z.array(z.string().trim().min(1)).min(1).max(AppData.ConnectorSchemasMaxPerCall),
        }),
        run: async ({ args }) => {
            const sections = args.tools.map((name) => {
                const resolved = resolveConnectorRouterEntry({ entries, name });

                if ("problem" in resolved) return `## ${name}\n${resolved.problem}`;

                const { entry } = resolved;

                return [
                    `## ${entry.name}`,
                    `${entryLabel({ entry })}: ${entry.tool.description || entry.tool.name}`,
                    "Arguments (JSON schema):",
                    JSON.stringify(entry.tool.input_schema || { type: "object", properties: {} }),
                ].join("\n");
            });

            return sections.join("\n\n");
        },
    };

    const execute: HarnessTool<ExecuteArgs> = {
        name: ConnectorExecuteToolName,
        description: `Runs connector tools through the user's connected accounts: one call, or up to ${AppData.ConnectorExecuteMaxCalls} that don't depend on each other, run together. Each call is one action, and the provider bills each; a call missing a required argument is sent back unrun. Name each tool as ${ConnectorSearchToolsToolName} gave it and pass the arguments its schema describes.`,
        schema: ExecuteSchema,
        timeout_ms: AppData.ConnectorToolTimeoutMs + 60 * 1000,
        run: async ({ args, signal }) => {
            const calls: Call[] = args.calls?.length ? args.calls : args.tool ? [{ tool: args.tool, arguments: args.arguments }] : [];

            if (!calls.length) throw new Error(`Give calls: [{ tool, arguments }], or one tool and its arguments.`);

            const outcomes = await Promise.all(
                calls.map(async (call): Promise<{ name: string; ok: boolean; output: HarnessToolOutput }> => {
                    const resolved = resolveConnectorRouterEntry({ entries, name: call.tool });

                    if ("problem" in resolved) return { name: call.tool, ok: false, output: resolved.problem };

                    const { entry } = resolved;

                    if (!entry.executor) {
                        const text =
                            (await entry.onMissingAccount?.()) ||
                            `No account is connected to ${entry.connector.name}, so this didn't run. Connect one in Settings > Connectors.`;

                        return { name: entry.name, ok: false, output: text };
                    }

                    const call_args = readCallArguments({ value: call.arguments });

                    if (typeof call_args == "string") return { name: entry.name, ok: false, output: `Not run: ${call_args}` };

                    const missing = missingRequiredArgs({ schema: entry.tool.input_schema, args: call_args });

                    if (missing.length) {
                        return {
                            name: entry.name,
                            ok: false,
                            output: `Not run (no action spent): ${missing.join(", ")} ${missing.length == 1 ? "is" : "are"} required. Read the schema with ${ConnectorGetToolSchemasToolName}.`,
                        };
                    }

                    try {
                        return {
                            name: entry.name,
                            ok: true,
                            output: await entry.executor.call({ tool: entry.tool.name, args: call_args, signal }),
                        };
                    } catch (error: unknown) {
                        if (signal.aborted) throw error;

                        return {
                            name: entry.name,
                            ok: false,
                            output: error instanceof Error ? error.message : String(error),
                        };
                    }
                }),
            );

            if (outcomes.every((outcome) => !outcome.ok)) {
                throw new Error(
                    outcomes.length == 1
                        ? String(outcomes[0]!.output)
                        : outcomes.map((outcome) => `${outcome.name}: ${String(outcome.output)}`).join("\n"),
                );
            }

            if (outcomes.length == 1) return outcomes[0]!.output;

            const images: HarnessToolImage[] = [];
            const text = outcomes
                .map((outcome) => {
                    const output = outcome.output;
                    const body = typeof output == "string" ? output : output.text;

                    if (typeof output != "string") images.push(...output.images);

                    return `## ${outcome.name}${outcome.ok ? "" : " (failed)"}\n${outcome.ok ? body : `Error: ${body}`}`;
                })
                .join("\n\n");

            return images.length ? { text, images } : text;
        },
    };

    const tools: HarnessTool[] = [search, schemas, execute];

    if (connectable.length) {
        const names = connectable.map(({ connector }) => connector.slug);

        tools.push({
            name: ConnectorConnectToolName,
            description: `Asks the user to connect an app they have no working account for, with a Connect card under your reply. Use it when the request needs that app; never tell them to connect it in a sentence alone. Apps: ${names.join(", ")}.`,
            schema: z.object({ app: z.string().trim().min(1).describe(`The app's prefix, e.g. ${names[0]}`) }),
            run: async ({ args }: { args: { app: string } }) => {
                const wanted = args.app.toLowerCase();
                const found = connectable.find(
                    ({ connector }) =>
                        connector.slug.toLowerCase() == wanted ||
                        connector.app.toLowerCase() == wanted ||
                        connector.name.toLowerCase() == wanted,
                );

                if (!found) {
                    throw new Error(`"${args.app}" isn't an app waiting to be connected here. These are: ${names.join(", ")}.`);
                }

                return found.connect();
            },
        } satisfies HarnessTool<{ app: string }>);
    }

    return tools;
}
