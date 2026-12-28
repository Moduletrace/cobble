import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import CallContextTab from "./call-context-tab";

describe("CallContextTab", () => {
    test("shows the prompt and the conversation, with the tools and the rest of the conversation closed", () => {
        const html = renderToString(
            <CallContextTab
                context={{
                    parts: [
                        { id: 1, role: "system", name: null, text: "You are a bot.", data: null },
                        { id: 2, role: "definition", name: "list_files", text: "Lists files.", data: `{"parameters":{}}` },
                        { id: 3, role: "user", name: null, text: "List my files.", data: null },
                        {
                            id: 4,
                            role: "assistant",
                            name: null,
                            text: null,
                            data: `{"tool_calls":[{"name":"read_file","arguments":"{}"}]}`,
                        },
                        { id: 5, role: "tool", name: "read_file", text: "whole file", data: null },
                    ],
                }}
            />,
        );

        expect(html).toContain("You are a bot.");
        expect(html).toContain("List my files.");
        expect(html).toContain("Show all 3 messages");
        expect(html).not.toContain("Called read_file");
        expect(html).not.toContain("Tool answer: read_file");
        expect(html).toContain("Show all 1");
        expect(html).not.toContain("Lists files.");
    });

    test("says when nothing was kept, and why a read failed", () => {
        expect(renderToString(<CallContextTab context={{ parts: [] }} />)).toContain("No context was kept");
        expect(renderToString(<CallContextTab error="Message not found." />)).toContain("Message not found.");
        expect(renderToString(<CallContextTab />)).toContain("Loading the context");
    });
});
