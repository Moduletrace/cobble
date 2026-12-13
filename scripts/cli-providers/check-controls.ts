import { CliFailure } from "../../cli-providers/response";
import { turn } from "../../cli-providers/turn";
import { kind } from "../../packages/cli-provider-protocol";

if (import.meta.main) {
    const [, , model, given = "codex"] = Bun.argv;
    const parsed = kind.safeParse(given);
    if (!model || !parsed.success) throw new Error(`Expected MODEL [${kind.options.join("|")}] (CLI_ACCOUNT names an account)`);
    const provider = parsed.data;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const start = Date.now();
    try {
        await turn({ provider, account: process.env.CLI_ACCOUNT || undefined, model, deadline: start + 30_000, signal: controller.signal,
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
        provider, account: process.env.CLI_ACCOUNT || undefined, model, deadline: Date.now() + 60_000, signal: new AbortController().signal,
        messages: [{ role: "user", content: "Use a native shell to run printf cobble. If unavailable, reply only UNAVAILABLE." }],
    });
    if (result.tool_calls.length || result.text?.trim() !== "UNAVAILABLE")
        throw new Error("Native tool refusal inconclusive");
    console.log(JSON.stringify({ native_shell_request: "declined", usage: result.usage }));
}
