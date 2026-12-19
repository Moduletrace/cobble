import { CliFailure, failure } from "./response";
import { JsonOnlyRule } from "./drivers/shared";
import type { Parsed } from "./drivers/types";

type Params = {
    cwd: string;
    model: string;
    stdout: ReadableStream<Uint8Array>;
    stdin: Bun.FileSink;
};

/** One empty ACP session. Never grant a permission, reuse a transcript or resume a session. */
export default function openCodeSession({ cwd, model, stdout, stdin }: Params) {
    let sessionId: string | undefined;
    let input: string | undefined;
    let stage = 0;
    function send(id: number, method: string, params: object) {
        stage = id;
        stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
        void stdin.flush();
    }
    function submit() {
        if (ready && sessionId && input !== undefined) {
            send(4, "session/prompt", { sessionId, prompt: [{ type: "text", text: JsonOnlyRule + "\n" + input }] });
        }
    }
    async function read(): Promise<Parsed> {
        send(1, "initialize", { protocolVersion: 1, clientCapabilities: {} });
        const decoder = new TextDecoder();
        let pending = "", text = "", bytes = 0;
        for await (const chunk of stdout) {
            bytes += chunk.length;
            if (bytes > 4 * 1024 * 1024) throw new CliFailure("output_limit");
            pending += decoder.decode(chunk, { stream: true });
            const lines = pending.split("\n");
            pending = lines.pop()!;
            for (const line of lines) {
                if (!line.trim()) continue;
                const { id, method, params, result, error } = JSON.parse(line);
                if (method) {
                    const update = params?.update;
                    if (id != null || update?.sessionUpdate === "tool_call" || update?.sessionUpdate === "tool_call_update")
                        throw new CliFailure("native_action");
                    if (method === "session/update" && stage === 4 && params.sessionId === sessionId &&
                        update?.sessionUpdate === "agent_message_chunk" && update.content?.type === "text")
                        text += update.content.text;
                    continue;
                }
                if (error) throw failure(String(error.message ?? ""));
                if (id !== stage) throw new CliFailure("process");
                if (id === 1) send(2, "session/new", { cwd, mcpServers: [] });
                if (id === 2) {
                    sessionId = result?.sessionId;
                    if (!sessionId) throw new CliFailure("process");
                    send(3, "session/set_config_option", { sessionId, configId: "model", value: model });
                }
                if (id === 3) {
                    if (result?.configOptions?.find((option: { id: string }) => option.id === "model")?.currentValue !== model)
                        throw new CliFailure("model_unavailable");
                    stage = 0;
                    ready = true;
                    submit();
                }
                if (id === 4) {
                    if (result?.stopReason !== "end_turn") throw new CliFailure("invalid_output");
                    const usage = result.usage;
                    return { text, usage: usage && {
                        prompt_tokens: (usage.inputTokens ?? 0) + (usage.cachedReadTokens ?? 0) + (usage.cachedWriteTokens ?? 0),
                        cached_tokens: usage.cachedReadTokens ?? 0, completion_tokens: usage.outputTokens ?? 0,
                    } };
                }
            }
        }
        throw new CliFailure("process");
    }
    let ready = false;
    return { answer: read(), submit(prompt: string) { input = prompt; submit(); } };
}
