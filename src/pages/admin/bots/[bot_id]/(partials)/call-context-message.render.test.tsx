import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import CallContextMessage from "./call-context-message";

describe("CallContextMessage", () => {
    test("names the tools a turn called and the tool an answer came from", () => {
        const call = renderToString(
            <CallContextMessage
                part={{
                    id: 1,
                    role: "assistant",
                    name: null,
                    text: null,
                    data: `{"tool_calls":[{"name":"read_file","arguments":"{}"}]}`,
                }}
            />,
        );
        const answer = renderToString(
            <CallContextMessage part={{ id: 2, role: "tool", name: "read_file", text: "whole file", data: null }} />,
        );

        expect(call).toContain("Called read_file");
        expect(answer).toContain("Tool answer: read_file");
        expect(answer).toContain("whole file");
    });
});
