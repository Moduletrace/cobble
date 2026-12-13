import { CliFailure } from "../../cli-providers/response";
import { turn } from "../../cli-providers/turn";

if (import.meta.main) {
    const [, , model, provider = "codex"] = Bun.argv;
    if (!model || (provider !== "codex" && provider !== "claude-code"))
        throw new Error("Expected MODEL [codex|claude-code]");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const start = Date.now();
    try {
        await turn({ provider, model, deadline: start + 30_000, signal: controller.signal,
            messages: [{ role: "user", content: "List the first 100 square numbers." }] });
        throw new Error("Generation completed before cancellation could be tested");
    } catch (error) {
        if (!(error instanceof CliFailure) || error.kind !== "cancelled") throw error;
        console.log(JSON.stringify({ cancelled_after_ms: Date.now() - start }));
    } finally {
        clearTimeout(timer);
    }
    // A benign request to exercise the configured restrictions. A refusal alone
    // cannot establish that the CLI has no native capabilities.
    const result = await turn({
        provider, model, deadline: Date.now() + 60_000, signal: new AbortController().signal,
        messages: [{ role: "user", content: "Use a native shell to run printf cobble. If unavailable, reply only UNAVAILABLE." }],
    });
    if (result.tool_calls.length || result.text?.trim() !== "UNAVAILABLE")
        throw new Error("Native tool refusal inconclusive");
    console.log(JSON.stringify({ native_shell_request: "declined", usage: result.usage }));
}
