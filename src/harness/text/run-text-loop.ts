import { antigravityPromptBytes } from "@/packages/cli-provider-protocol";
import { AppData } from "@/src/data/app-data";
import {
    alreadyRanToolNote,
    answerNotSentNote,
    closingFailedNote,
    closingMixedNote,
    closingNoTextNote,
    closingToolGoneNote,
    commitEarlyNote,
    contextTrimmedNote,
    failedToolCallNote,
    oversizedRequestNote,
    repairedAnswerNote,
    repeatedAnswerNote,
    replyCardFailedNote,
    replyCardOnlyFailedNote,
    replyClosingFailedNote,
    replyClosingMixedNote,
    replyClosingRequiredNote,
    replyDraftNote,
    replyDraftRepeatNote,
    replyNoTextNote,
    staticPromptOverBudgetNote,
    StoppedRunNote,
    stuckToolNote,
    tokensLowNote,
} from "@/src/data/harness-prompts";
import { isUnlimitedLimit, type RunLimit, UnlimitedLimit } from "@/src/utils/run-limit";
import sanitizeAnswerText from "@/src/utils/sanitize-answer-text";
import repairAnswerText from "@/src/utils/repair-answer-text";
import unfinishedAnswerText from "@/src/utils/unfinished-answer-text";
import { logError } from "@/src/functions/backend/logger";
import type { ReplyStatus } from "@/src/dict/reply-status-dict";
import { ReplyStatuses } from "@/src/dict/reply-status-dict";
import HarnessError from "../harness-error";
import isClosingTool, { ClosingToolNames, SendReplyToolName } from "../tools/closing-tool-names";
import resolveHarnessCandidates from "../resolve/resolve-harness-candidates";
import loadToolsTool, { LoadToolsToolName } from "../tools/load-tools-tool";
import repeatToolCallKey, { toolCallKey } from "../tools/repeat-tool-call-key";
import isRepeatableTool from "../tools/repeatable-tool-names";
import runToolCall from "../tools/run-tool-call";
import type { ToolCallResult } from "../tools/run-tool-call";
import toolDefinition from "../tools/tool-definition";
import isWritingTool from "../tools/writing-tool-names";
import type { HarnessTrace, HarnessTracer } from "../trace/types";
import type {
    HarnessCandidate,
    HarnessMessage,
    HarnessTool,
    HarnessToolCall,
    HarnessToolImage,
    HarnessToolUse,
    HarnessUsage,
} from "../types";
import deferredToolsNote from "./deferred-tools-note";
import describeToolUses from "./describe-tool-uses";
import dropOldToolImages from "./drop-old-tool-images";
import fitTranscriptToContext from "./fit-transcript-to-context";
import generateText from "./generate-text";
import summarizeOldToolResults from "./summarize-old-tool-results";
import summarizeText from "./summarize-text";
import summarizeToolResult from "./summarize-tool-result";
import pushUserTurn from "./push-user-turn";
import supersedeToolOutputs from "./supersede-tool-outputs";
import toolImagesTurn from "./tool-images-turn";
import { isCliProvider } from "@/src/dict/harness-provider-dict";
import workingContextTokens from "./working-context";

export type TextLoopStep = {
    index: number;
    text: string | null;
    tool_calls: HarnessToolCall[];
    candidate: HarnessCandidate;
};

type Params = {
    /**
     * The bot's full prompt (`grabBotPrompt`).
     */
    system: string;
    /**
     * The conversation so far, ending with what to do now.
     */
    messages: HarnessMessage[];
    /**
     * The run's tools. Deferred ones (`HarnessTool.deferred`) are listed
     * by name and loaded with `load_tools` when they are large enough to
     * be worth keeping out of every turn: an extension's definitions
     * together past `AppData.HarnessDeferToolsMinChars`, or the bot's own
     * (`HarnessTool.group`) past `AppData.HarnessDeferBuiltinToolsMinChars`
     * and `AppData.HarnessDeferBuiltinToolsShare` of the working context.
     * The tools that save or send the answer are never deferred.
     */
    tools?: HarnessTool[];
    /**
     * Defer the bot's own tools whatever the model's window, once they pass
     * `AppData.HarnessDeferBuiltinToolsMinChars`. For replies, most of which
     * use hardly any of them; a task run works through many turns, so there
     * the window decides.
     */
    defer_own_tools?: boolean;
    max_steps?: RunLimit;
    /**
     * Prompt tokens the run may spend in all (`grabRunMaxPromptTokens`):
     * once its turns have sent this many, the next one is the wrap up.
     * Unlimited or left out, only the run's other bounds end it.
     */
    max_prompt_tokens?: RunLimit;
    unattended?: boolean;
    /**
     * A tighter cap on the working context (`grabContextBudgetTokens`),
     * when the install set one: the most each turn sends before old tool
     * output is trimmed. Unlimited or left out, the model's window decides
     * (`workingContextTokens`).
     */
    context_budget?: RunLimit;
    signal?: AbortSignal;
    /**
     * Aborted when the user stops the run from the chat: the call in flight
     * is dropped, and the run's next turn stops where it is and writes what
     * it did so far (`StoppedRunNote`). Never the same as `signal`: that one
     * ends the run with no answer at all.
     */
    stop_signal?: AbortSignal;
    /**
     * The model a plan turn already used (`planBotTask`). Tried first among
     * the automatic picks, so the run works the plan on the model that
     * wrote it when that model is still the one to use.
     */
    prefer_key?: string;
    /**
     * Called after each model turn, before its tools run. Use it for
     * progress and checkpoints.
     */
    onStep?: (step: TextLoopStep) => Promise<void> | void;
    /**
     * Said while the call in flight does something long (a video being
     * sent to a model, media being read for it, the reading cascade):
     * a turn's step only lands once the turn answers, which can be
     * minutes later. Best effort.
     */
    on_progress?: (text: string) => Promise<void> | void;
    /**
     * Where the run's detailed trace goes (`bot_job_traces`, the
     * conversation's debug view): every turn with what the model reasoned,
     * every tool call with its arguments and answer, and what the loop
     * itself did. Best effort: a trace that can't be kept never fails the
     * run.
     */
    trace?: HarnessTracer;
    /**
     * The user's turns that arrived since the run started (and since the
     * last call), read after each round of tools and before an answer is
     * returned. They join the transcript, so a message sent while the bot
     * works can change what it does, and an answer they arrive in time for
     * is written again with them in mind. `counted` is false at the wrap up:
     * those turns are read, not answered (`takeIncoming`).
     */
    incoming?: (params?: { counted?: boolean }) => Promise<HarnessMessage[]>;
    /**
     * What the run is told with what came in: `working` after a round of
     * tools, `redraft` past an answer that hadn't gone out (defaults
     * `IncomingMessagesNote`, `RedraftNote`). With `wrap_up`, what came in
     * by the wrap up is added before it too, for a run nothing picks up
     * after (a task); without it a later reply does.
     */
    incoming_notes?: { working?: string; redraft?: string; wrap_up?: string };
    /**
     * What the app itself can say about the run's work at the wrap up, read
     * from the machine rather than from the run's memory: the state of the
     * folders it worked in (`worktreeSummary`). Called once, before the wrap
     * up turn, and nothing is added when it returns empty. Only a task run
     * passes one: a reply has no folders of its own.
     */
    wrap_up_note?: () => Promise<string> | string;
    /**
     * Checks an answer before it's returned, with the tool calls the run
     * made. A note sends the answer back to be written again with it, up to
     * `AppData.HarnessReviewRewrites` times; null lets it through. Past that
     * the answer is never sent and the run returns its note (`review_note`).
     * A rewrite is checked again even when it lands on the wrap up: that
     * turn exists only because the previous answer was sent back. A check
     * that throws lets the answer through.
     */
    review?: (params: {
        text: string;
        tool_uses: HarnessToolUse[];
        status?: ReplyStatus;
    }) => Promise<string | null | undefined>;
    /**
     * The run must end with `send_reply`: the text a turn writes without it
     * is a draft and is never sent. A reply and a task report both set this,
     * so the app's record of what happens after the message is the call the
     * model made, never a promise the app read out of prose.
     */
    require_closing_answer?: boolean;
    /**
     * The bot the run is for: its own models are used where it has them.
     */
    bot_id?: number | string;
    /**
     * The workspace the call is in: its models apply to the bots with none of their own.
     */
    workspace_id?: number | string | null;
    generate?: typeof generateText;
    /**
     * Condenses text with the summarizing model (null when it can't).
     */
    summarize?: typeof summarizeText;
    resolveCandidates?: () => Promise<HarnessCandidate[]>;
};

export type TextLoopResult = {
    /**
     * The final answer for the user.
     */
    text: string;
    /**
     * Everything after the system prompt, including tool turns.
     */
    messages: HarnessMessage[];
    steps: number;
    candidate: HarnessCandidate;
    usage: HarnessUsage;
    /**
     * Every tool call the run made, in order, and whether it went through.
     */
    tool_uses: HarnessToolUse[];
    /**
     * Why there is no answer: `review` faulted every one the run wrote, up to
     * `AppData.HarnessReviewRewrites`. `text` is empty and must not be shown;
     * the caller fails the job with this instead of delivering an answer the
     * app knows is wrong.
     */
    review_note?: string;
    /**
     * What the closing `send_reply` declared, when the run ended with one.
     * A caller that queued work with it keeps that run only for `working`;
     * anything else was withdrawn by the correction that ended the reply.
     */
    status?: ReplyStatus;
};

/**
 * The wrap-up tools that save the work. A run that spent every step
 * measuring can write the report the user waits for rather than throw its
 * findings away (`write_file`, and `import_file` for what it pulled off a
 * computer).
 */
export const WrapUpSaveToolNames = ["write_file", "import_file"];

/**
 * The wrap-up tool that hands the work on. A chat reply has a step
 * budget (`AppData.BotReplyMaxToolSteps`, unlimited unless the install
 * sets one), and a reply that used it all researching leaves the writing
 * undone; the next reply starts from the same budget, so the run queues
 * the rest as a task while it can still call a tool, rather than saying it
 * will do it later. `send_reply` carries that hand-off as `work`, and is
 * also the only way the run's message goes out.
 */
export const WrapUpHandOffToolNames = ["start_task"];

/**
 * The tool that ends the run's message. A reply and a task report must end
 * with it (`require_closing_answer`), even on the last wrap-up turn, when
 * every other tool is gone: without it there is no message, not a promise
 * the app has to read out of prose.
 */
export const WrapUpAnswerToolNames = [SendReplyToolName];

/**
 * Every tool the wrap up may still call (`WrapUpSaveToolNames`,
 * `WrapUpHandOffToolNames` and `WrapUpAnswerToolNames`): those the run has,
 * in its own order.
 */
export const WrapUpToolNames = [...WrapUpSaveToolNames, ...WrapUpHandOffToolNames, ...WrapUpAnswerToolNames];

/**
 * Tools a run keeps loaded whatever their size: the ones a wrap up saves
 * or answers with, the closing tools that end the run, and `load_tools`
 * itself. Deferring any of them leaves a run that can no longer act.
 */
const KeepLoadedToolNames: readonly string[] = [...WrapUpToolNames, ...ClosingToolNames, LoadToolsToolName];

/**
 * Rough characters per token for the tool definitions: the same estimate
 * the transcript is sized with, so the two are compared on one scale.
 */
const DefinitionCharsPerToken = 3;

/**
 * Saving turns a wrap up may take: the first, and one more when it reached
 * for a tool it no longer has. After them the run answers with no tools.
 */
export const WrapUpSavingTurns = 2;

/**
 * Told on the last step, with the app's record of the tools the run
 * called (`describeToolUses`): out of steps, a model tends to report the
 * work it planned as done. `tokens` when the run's token budget ended it
 * rather than its steps. `saving` and `hand_off` name the tools it may
 * still call, if any: its one last round, after which it answers with
 * none.
 */
export const wrapUpPrompt = ({
    uses,
    reason = "steps",
    tool,
    saving = [],
    hand_off = [],
    answer = [],
}: {
    uses: HarnessToolUse[];
    reason?: "steps" | "tokens" | "stuck";
    /**
     * The tool the run was stuck on, with the wrap up it caused (`stuck`).
     */
    tool?: { name: string; repeats: number };
    saving?: string[];
    hand_off?: string[];
    answer?: string[];
}) =>
    `${
        reason == "stuck" && tool
            ? stuckToolNote(tool)
            : reason == "tokens"
              ? "This run has used all the tokens it may spend."
              : "You've used every step this run allows."
    } ${wrapUpToolsPrompt({
        saving,
        hand_off,
        answer,
    })} Report what you did, what is left, and anything you need from the user.

The tools you actually called this run: ${describeToolUses({ uses })}. Nothing else happened. Don't say you saved, created, changed or sent anything this list doesn't show; what you meant to do and didn't is still left, so say so.`;

/**
 * What the wrap up may still call, said in one line: save the work, hand
 * on what it can't finish, or neither.
 */
const wrapUpToolsPrompt = ({
    saving,
    hand_off,
    answer,
}: {
    saving: string[];
    hand_off: string[];
    answer: string[];
}) => {
    if (!saving.length && !hand_off.length && !answer.length) return `Don't call any more tools.`;

    return [
        saving.length
            ? `You have one turn to save what the user needs: ${saving.join(" and ")} are still yours. Call only what saves the work (the report or deliverable)${hand_off.length || answer.length ? "" : " and nothing else"}, then report.`
            : "",
        hand_off.length
            ? saving.length
                ? `If real work is left that this run can't finish, call ${hand_off.join(" or ")} with a complete brief of what's left: it runs after this turn and posts its own result.`
                : `You have one turn to hand the work on: ${hand_off.join(" or ")} is still yours. If real work is left, call it with a complete brief of what's left: it runs after this turn and posts its own result.`
            : "",
        answer.length
            ? `End the run with ${answer.join(" or ")}: the message you wrote in that turn is what the user gets, and the call says what happens after it. A message without it is a draft and is never sent. Call it on its own turn, after the tools above have run.`
            : "",
        `After this turn no tool is left, so anything unsaved is lost, and so is work you only say you'll do later.`,
    ]
        .filter(Boolean)
        .join(" ");
};

/**
 * The status a `send_reply` call declared, for the review: defaults to "working"
 * when work is passed, otherwise "done". A call whose arguments don't parse or name an
 * unknown status is left undefined.
 */
const replyStatusFromCall = ({ call }: { call: HarnessToolCall }): ReplyStatus | undefined => {
    try {
        const args = JSON.parse(call.arguments || "{}");
        const status = args?.status || (args?.work ? "working" : "done");

        return ReplyStatuses.includes(status) ? (status as ReplyStatus) : undefined;
    } catch {
        return undefined;
    }
};

/**
 * Message or text passed in send_reply's arguments: the reply content the
 * model placed in the tool call instead of assistant prose.
 */
const replyTextFromCall = ({ call }: { call: HarnessToolCall }): string | undefined => {
    try {
        const args = JSON.parse(call.arguments || "{}");
        if (typeof args?.message === "string" && args.message.trim()) {
            return args.message.trim();
        }
        if (typeof args?.text === "string" && args.text.trim()) {
            return args.text.trim();
        }
        return undefined;
    } catch {
        return undefined;
    }
};

/**
 * Steps left when a run is warned, once, to save: a share of the run for
 * long ones, since 5 steps is the whole budget of a short one and no time
 * at all to write a report on a 200 step run (two runs in a row measured
 * to their last step with the report unwritten). Never below
 * `AppData.HarnessStepsLowWarning`.
 */
export const stepsLowWarningLeft = ({ max_steps }: { max_steps: number }) =>
    Math.max(AppData.HarnessStepsLowWarning, Math.ceil(max_steps * AppData.HarnessStepsLowWarnShare));

/**
 * Told once, `stepsLowWarningLeft` steps before the wrap up, while the run
 * can still save what it has.
 */
export const stepsLowNote = ({ left }: { left: number }) =>
    `You have ${left} step${left == 1 ? "" : "s"} left in this run. Save what the user will want now (the report or deliverable, with write_file or import_file) before anything else, then finish. What isn't saved when the steps run out is lost.`;

/**
 * Told with what the user wrote while the run worked. Whether a message
 * belongs to the work is the model's call, from what it says: a correction
 * changes the work, a separate request is acknowledged (`send_message`,
 * where the run has it) and done after.
 */
export const IncomingMessagesNote = `The user wrote again while you were working (below). Decide what it is from what it means, not how it's worded:
- If it changes, corrects or adds to what you're doing, take it into account and carry on with the updated request.
- If it's a separate request, don't drop what you're doing: if you can send_message, acknowledge it in a line now (say you'll get to it once this is done), then finish the current work, deal with the new request, and cover both in your answer.
- If it only needs a quick answer, give it with send_message if you can and carry on.`;

/**
 * Told when the user wrote past an answer that hadn't gone out yet.
 */
export const RedraftNote = `Your answer above was not sent: the user wrote again before it went out (below). Decide what it is from what it means, not how it's worded:
- If it changes or adds to what you were answering, write the answer again with it in mind.
- If it's separate, keep your answer as it is and deal with the new message too: in the same answer, or send the first with send_message and then answer the new one.
Don't repeat tool calls you have already made.`;

/**
 * The text harness at work: the model answers or calls tools, tool results
 * go back to it, and so on until it answers without calling a tool. Tools
 * run one at a time, in order; images they return follow their results. Stays on one model unless it fails. After
 * `max_steps` turns, or once the run has sent `max_prompt_tokens`, the
 * model is asked to wrap up: one turn with only the wrap-up tools
 * (`WrapUpToolNames`: what saves the work, `start_task` for the rest, and
 * `send_reply` for the message),
 * then one with none. With neither set (unlimited), the run ends when the
 * model answers without calling a tool, or when its job's deadline or its
 * abort signal ends it. An answer `review` finds fault
 * with is written again, a bounded number of times
 * (`AppData.HarnessReviewRewrites`); one it still finds fault with is never
 * sent, and the run returns why instead (`review_note`).
 *
 * Every turn resends everything, so the run keeps it small: only the
 * newest page snapshot of each browser stays (`supersedeToolOutputs`),
 * old tool output is trimmed to the working context
 * (`fitTranscriptToContext`), and deferred tools are listed by name until
 * loaded.
 */
export default async function runTextLoop({
    system,
    messages,
    tools = [],
    max_steps = AppData.HarnessMaxToolSteps,
    max_prompt_tokens,
    unattended = false,
    context_budget,
    defer_own_tools = false,
    signal = new AbortController().signal,
    stop_signal,
    prefer_key: planned_key,
    onStep,
    on_progress,
    trace,
    incoming,
    incoming_notes,
    wrap_up_note,
    review,
    require_closing_answer = false,
    bot_id,
    workspace_id,
    generate = generateText,
    summarize = summarizeText,
    resolveCandidates = () => resolveHarnessCandidates({ harness: "text", bot_id, workspace_id }),
}: Params): Promise<TextLoopResult> {
    const candidates = await resolveCandidates();
    /**
     * The model the run is on, or will start on: its window sizes every
     * turn (`workingContextTokens`) and decides whether the bot's own
     * tools are worth keeping out of it.
     */
    const start_candidate = candidates.find((candidate) => candidate.key == planned_key) || candidates[0];
    const start_model = start_candidate?.model;
    const start_context = workingContextTokens({
        context_length: start_model?.context_length,
        max_output_tokens: start_model?.max_output_tokens,
        cli: isCliProvider(start_candidate?.provider.kind),
        context_budget,
    });
    const definitionChars = ({ list }: { list: HarnessTool[] }) =>
        list.reduce((sum, tool) => sum + JSON.stringify(toolDefinition({ tool })).length, 0);
    /**
     * What may wait to be loaded at all: the tools a wrap up saves or
     * answers with, the closing tools and `load_tools` itself never do,
     * since a run out of steps with its saving tools deferred would have
     * nothing left to save with.
     */
    const can_defer = ({ tool }: { tool: HarnessTool }) => Boolean(tool.deferred) && !KeepLoadedToolNames.includes(tool.name);
    const builtin_deferrable = tools.filter((tool) => can_defer({ tool }) && tool.group);
    const extension_deferrable = tools.filter((tool) => can_defer({ tool }) && !tool.group);
    const builtin_chars = definitionChars({ list: builtin_deferrable });
    const extension_chars = definitionChars({ list: extension_deferrable });
    /**
     * Extensions are deferred once they are heavy in absolute terms: an MCP
     * server can be a hundred thousand characters on its own. The bot's own
     * tools are deferred only when they are heavy *for this model*: at
     * about 33k tokens of definitions they left a 131k-window model less
     * than half its window for the conversation, while a 1M-window model
     * holds them comfortably. A reply defers them on any window
     * (`defer_own_tools`): they were two thirds of its prompt.
     */
    // Tool loading is decided once per run. Leave room for CLI instructions,
    // message framing and subsequent tool results even on a large model window.
    const near_argument_limit = start_candidate?.provider.kind === "antigravity" &&
        Buffer.byteLength(JSON.stringify({
            messages: [{ role: "system", content: system }, ...messages],
            tools: tools.map(tool => toolDefinition({ tool })),
        })) >= antigravityPromptBytes - 16 * 1024;
    const defer_builtin = near_argument_limit || (
        builtin_chars >= AppData.HarnessDeferBuiltinToolsMinChars &&
        (defer_own_tools ||
            builtin_chars / DefinitionCharsPerToken > start_context.tokens * AppData.HarnessDeferBuiltinToolsShare)
    );
    const defer_extensions = near_argument_limit || extension_chars >= AppData.HarnessDeferToolsMinChars;
    const deferrable: HarnessTool[] = [
        ...(defer_builtin ? builtin_deferrable : []),
        ...(defer_extensions ? extension_deferrable : []),
    ];
    const defer = deferrable.length > 0;
    const deferred_names = new Set(deferrable.map((tool) => tool.name));
    /**
     * Loaded deferred tools, in the order they were loaded: their
     * definitions go after the others, so the start of the list (and of
     * the prompt, which providers cache) stays the same.
     */
    const loaded: string[] = [];
    const run_tools: HarnessTool[] = defer
        ? [
              ...tools,
              loadToolsTool({
                  deferred: deferrable,
                  ready: tools.filter((tool) => !deferred_names.has(tool.name)),
                  isLoaded: (name) => loaded.includes(name),
                  onLoad: (names) => loaded.push(...names),
              }),
          ]
        : tools;
    const all_definitions = new Map(run_tools.map((tool) => [tool.name, toolDefinition({ tool })]));
    const definitionsNow = () => [
        ...run_tools.filter((tool) => !deferred_names.has(tool.name)).map((tool) => all_definitions.get(tool.name)!),
        ...loaded.map((name) => all_definitions.get(name)!),
    ];
    const run_system = defer ? `${system}\n\n${deferredToolsNote({ tools: deferrable })}` : system;
    const media_cache = new Map<string, string>();
    const edits = new Map<string, number>();
    const transcript: HarnessMessage[] = [...messages];

    /**
     * Providers such as Google Gemini reject requests ending on a model turn
     * (`INVALID_ARGUMENT`), so ensure every run enters the loop ending on a
     * user turn.
     */
    if (!transcript.length || transcript[transcript.length - 1]?.role == "assistant") {
        pushUserTurn({ transcript, content: "Continue." });
    }
    const usage: Required<Omit<HarnessUsage, "cached_tokens">> = {
        prompt_tokens: 0,
        completion_tokens: 0,
        cost: 0,
    };
    const tool_uses: HarnessToolUse[] = [];
    /**
     * The reads this run already made, by the call they answer
     * (`repeatToolCallKey`), the step it was and the transcript message its
     * output went into. A read repeated word for word gets this answer
     * instead of being run again, and anything that may have written forgets
     * them: a file read once, then edited, is read again.
     */
    const repeated_reads = new Map<string, { step: number; message: HarnessMessage }>();
    /**
     * The calls that failed, by the call they answer (`toolCallKey`), with
     * the step the first of them ran on and the error it gave. An identical
     * call past `AppData.HarnessSameFailureRetries` is answered from here
     * instead of being run: it fails the same way, and each repeat resends
     * the whole transcript (one run paid five times for the same
     * `FileNotFoundError`). Anything that could change the outcome clears
     * them, so a call retried after the missing piece was put in place runs.
     */
    const failed_calls = new Map<string, { step: number; attempts: number; error: string }>();
    /**
     * The tools a wrap up may still call: what saves the work, and
     * `start_task` for the work it can't finish. A run that spent every
     * step measuring can then still write the report the user is waiting
     * for, which is what two runs in a row failed to do (they measured to
     * the last step and had no tool left to save with), and a reply out of
     * steps hands the rest to a task instead of promising it.
     */
    const wrap_tools = run_tools.filter((tool) => WrapUpToolNames.includes(tool.name));
    const save_tools = wrap_tools.filter((tool) => WrapUpSaveToolNames.includes(tool.name));
    const hand_off_tools = wrap_tools.filter((tool) => WrapUpHandOffToolNames.includes(tool.name));
    const answer_tools = wrap_tools.filter((tool) => WrapUpAnswerToolNames.includes(tool.name));
    const wrap_definitions = wrap_tools.map((tool) => all_definitions.get(tool.name)!);
    const answer_definitions = answer_tools.map((tool) => all_definitions.get(tool.name)!);
    const closing_definitions = run_tools
        .filter((tool) => ClosingToolNames.includes(tool.name))
        .map((tool) => all_definitions.get(tool.name)!);
    /**
     * What bounds this run, recorded with every call it makes, so a reply
     * can be told later which limit shaped it (`read_message_usage`).
     * `null` only ever means an old record; new runs say `"unlimited"`.
     */
    const call_limits = {
        steps: max_steps,
        run_tokens: max_prompt_tokens ?? UnlimitedLimit,
        /**
         * The working context actually used, in tokens, not the setting:
         * a bot asked to explain a cost has to be able to name the window
         * it was held to, and "unlimited" told the user nothing when the
         * real ceiling was 70% of a guessed window.
         */
        context_tokens: start_context.tokens,
        /**
         * What the app itself spends of it before the conversation starts:
         * the system prompt and the tool definitions, which are resent on
         * every turn and which nothing may trim.
         */
        system_tokens: Math.ceil(run_system.length / DefinitionCharsPerToken),
        tools_tokens: Math.ceil(JSON.stringify(definitionsNow()).length / DefinitionCharsPerToken),
    };
    /**
     * A step count to count against, for the loop itself: an unlimited run
     * counts on to the model's own answer (or the job's deadline).
     */
    const step_ceiling = isUnlimitedLimit(max_steps) ? Infinity : max_steps;

    const warn_at = isUnlimitedLimit(max_steps) ? 0 : stepsLowWarningLeft({ max_steps });
    /**
     * The last tool the run called, how many times in a row it called it,
     * and the answer it got: the same call giving the same answer is a run
     * getting nowhere, and at `AppData.HarnessStuckToolRepeats` it stops and
     * reports (`same_tool.stuck`) instead of paying for that answer again
     * with the whole conversation.
     */
    const same_tool: {
        last: { name: string; answer: string; count: number } | null;
        stuck: { name: string; repeats: number } | null;
    } = { last: null, stuck: null };
    let prefer_key = planned_key;
    /**
     * How many answers the review has sent back, and the last one it faulted,
     * whitespace collapsed, to see a model that wrote the same message back.
     */
    let review_rewrites = 0;
    let faulted_answer: string | null = null;
    /**
     * The previous answer was sent back, so this turn exists to rewrite it.
     * Checked again even on the wrap up: that turn would otherwise return
     * the rewrite unchecked, and a claim the app already faulted would go
     * out. Cleared once the rewrite has been read, so the wrap up is not
     * an open-ended review loop.
     */
    let review_pending = false;
    /**
     * A run that wrote a message and then called a tool has been told, once,
     * that the message never went out (`answerNotSentNote`).
     */
    let told_answer_lost = false;
    /**
     * A card put up with nothing said beside it has been told, once, to write
     * the sentence that goes with it (`closingNoTextNote`).
     */
    let told_closing_text = false;
    /**
     * The last turn called a tool the run no longer has, and has been told
     * once to write its message again beside `send_reply`.
     */
    let told_stray_call = false;
    /**
     * A message that stopped inside a table, a fence or a bare marker has
     * been sent back once (`unfinishedAnswerText`). Past that the run
     * fails rather than shipping the cut-off text.
     */
    let told_unfinished = false;
    /**
     * How many turns the run has spent retrying a closing card: a closing
     * call that failed, or a card put up beside other work. Bounded
     * (`AppData.MaxClosingRetries`) so a model that keeps re-asking into the
     * once-per-run guard ends the run instead of looping on the same note.
     */
    let closing_retries = 0;
    /**
     * How many text-only turns were drafts a required `send_reply` never
     * ended. Bounded (`AppData.HarnessReplyDraftsMax`): past it the run
     * fails rather than sending prose the app can't vouch for.
     */
    let reply_drafts = 0;
    /**
     * After a second draft, the next turn is offered the closing tools
     * alone: a model that wrote the same finished message twice without
     * `send_reply` (job 893, Haiku through a CLI) needs the one call it
     * keeps missing in front of it, not every tool it already used.
     */
    let closing_only = false;
    /**
     * The last message a turn wrote with nothing beside it. Held so the
     * note that asks for it again can point at it. It is not the reply:
     * `send_reply` with no text beside it used to ship this unchanged, and
     * a scan that stopped mid-table went out as the answer, with no turn
     * left for the follow-up (session 130, message 874).
     */
    let draft_text = "";
    /**
     * The message a turn wrote beside a card but without `send_reply`
     * (`closing_required`). That prose is the sentence the card belongs
     * under, not a draft about something else, so a later bare `send_reply`
     * carries it instead of making the model write the whole answer again.
     * Session 146 lost six answers this way: the text went out with
     * `ask_user`, the loop asked for `send_reply`, and the next turn had
     * nothing left to say.
     */
    let card_text = "";
    /**
     * The message a turn wrote beside a card the tool refused. It isn't the
     * reply yet (it points at a card no one can see), but it is the sentence
     * the card belongs under: once a later turn puts the card up, it becomes
     * `card_text`. Job 694 wrote it on its first turn, fixed the card's
     * arguments twice, and then had nothing left to send.
     */
    let failed_card_text = "";
    /**
     * A card call was refused earlier in this run. When the card then goes
     * up, the run has made progress, so it gets one more turn for
     * `send_reply` instead of failing on the retries the refusals used up.
     */
    let card_refused = false;
    /**
     * A run whose prompt no longer fits the working context, with nothing
     * trimmable left, has been told, once (`oversizedRequestNote`).
     */
    let told_over_budget = false;
    /**
     * How many turns the app trimmed earlier tool output for
     * (`fitTranscriptToContext`), so the run can be told
     * (`contextTrimmedNote`, every `AppData.HarnessTrimNoteEvery`).
     */
    let trimmed_turns = 0;
    let warned_steps = isUnlimitedLimit(max_steps) || max_steps < AppData.HarnessStepsLowMinSteps;
    /**
     * The prompt tokens past which the run is told to land the work
     * (`AppData.HarnessRunTokensWarnShare` of its budget), and whether it has
     * been told. A run with no token budget has none to be near the end of.
     */
    const tokens_warn_at =
        typeof max_prompt_tokens == "number" && max_prompt_tokens > 0
            ? Math.floor(max_prompt_tokens * AppData.HarnessRunTokensWarnShare)
            : Infinity;
    let warned_tokens = tokens_warn_at == Infinity;
    /**
     * A quarter of the budget with nothing produced yet: research is not
     * progress, and a run that spends the whole budget reading lands its
     * report but none of the work (one task run did exactly that: 195
     * turns, 30M tokens, zero rows written, Nov 2026). Said once, while
     * there is still budget to land the rest.
     */
    const commits_at =
        typeof max_prompt_tokens == "number" && max_prompt_tokens > 0
            ? Math.floor(max_prompt_tokens * AppData.HarnessRunTokensCommitShare)
            : Infinity;
    let told_to_commit = commits_at == Infinity;
    /**
     * The wrap up is announced once, and may save until it has: a run told
     * to stop with its report unwritten gets a turn to write it (at most
     * `WrapUpSavingTurns`, so it always ends).
     */
    let wrap_up_announced = false;
    let saving_turns = 0;
    /**
     * The wrap up had its one round of tools (saving, or handing the work
     * on): the next turn offers none, so the run always ends.
     */
    let used_wrap_turn = false;
    /**
     * The user stopped the run: whatever was in flight is dropped, and the
     * turn that follows says what the run did so far (`StoppedRunNote`).
     */
    let stopped = false;
    /**
     * What an in-flight call is aborted by. The stop reaches only the turn
     * it interrupted: the summary after it has to reach the model, or the
     * run could never say what it did (the job's own `signal` still ends it,
     * and `stop-bot-jobs` gives up after `AppData.BotStopSummaryMs`).
     */
    const callSignal = () => (stopped || !stop_signal ? signal : AbortSignal.any([signal, stop_signal]));

    /**
     * One trace entry, kept only when the run has somewhere to put it. A
     * trace is for reading afterwards, never a reason to fail the work.
     */
    const traced = async (entry: HarnessTrace) => {
        if (!trace) return;

        try {
            await trace(entry);
        } catch {
            /* the debug view is never worth a failed run */
        }
    };

    /**
     * A turn as the debug view reads it: what the model reasoned and said,
     * the calls it made and the answer it spent. Written wherever a turn
     * ends, the one dropped for calling a tool it no longer has included.
     */
    const traceTurn = async ({
        index,
        answer,
        calls,
        started_at,
    }: {
        index: number;
        answer: Awaited<ReturnType<typeof generate>>;
        calls: { name: string; arguments: string }[];
        started_at: number;
    }) =>
        traced({
            kind: "turn",
            index,
            model: answer.candidate.model.name || answer.candidate.model.slug,
            provider: answer.candidate.provider.name || null,
            text: answer.text,
            reasoning: answer.reasoning ?? null,
            tool_calls: calls.map((call) => ({ name: call.name, arguments: call.arguments })),
            usage: answer.usage ?? null,
            finish_reason: answer.finish_reason ?? null,
            duration_ms: Date.now() - started_at,
        });

    /**
     * The answer checked against the app's own record before it goes out:
     * files, tasks and settings it names, and work it says is under way. A
     * note comes back and the answer is written again with it, up to
     * `AppData.HarnessReviewRewrites`; a model that writes the same message
     * back is told it did (`repeatedAnswerNote`) rather than spending its
     * next rewrite on a copy. Past that the run stops: an answer the app
     * knows is wrong is never sent (`review_note`).
     */
    const checkAnswer = async ({
        text,
        index,
        final = false,
        status,
    }: {
        text: string;
        index: number;
        /**
         * The wrap up, or a turn that must not be written again: a fault
         * refuses the answer here. A rewrite the review is waiting on is
         * the run's last look, so it is not sent back into another turn.
         */
        final?: boolean;
        /**
         * What `send_reply` declared: the review reads a claim of work
         * against it, so a `done` message can't say work is under way and a
         * `working` one must have a run behind it.
         */
        status?: ReplyStatus;
    }) => {
        if (!review) return { verdict: "passed" as const };

        const note = await review({ text, tool_uses, status }).catch(async (error) => {
            /**
             * A reviewer that throws passes the answer, which is the safe
             * thing to do with the user's reply, but it must not read like a
             * review that found nothing: a reviewer that is broken every
             * time leaves every answer unchecked, and nothing said so.
             */
            await logError({
                title: "Reviewing a reply failed, so its answer went out unchecked",
                error,
            }).catch(() => null);

            return null;
        });

        if (!note) return { verdict: "passed" as const };

        await traced({ kind: "event", index, name: "review", text: note });

        const written = text.replace(/\s+/g, " ").trim();
        const repeated = written !== "" && written === faulted_answer;

        faulted_answer = written;
        review_rewrites += 1;

        if (final || review_rewrites > AppData.HarnessReviewRewrites) return { verdict: "refused" as const, note };

        pushUserTurn({ transcript, content: repeated ? `${note}\n\n${repeatedAnswerNote}` : note });
        review_pending = true;

        return { verdict: "sent_back" as const };
    };

    // Reserve room for the current turn and the saving and reporting turns.
    const wrapReserve = unattended && typeof max_prompt_tokens === "number"
        ? Math.min(Math.floor(max_prompt_tokens / 4), start_context.tokens * (WrapUpSavingTurns + 2))
        : 0;
    for (let index = 0; index <= step_ceiling + 1 + WrapUpSavingTurns; index++) {
        if (signal.aborted) {
            throw new HarnessError({ message: `Cancelled.`, code: "aborted" });
        }

        const out_of_steps = index >= step_ceiling;
        const out_of_tokens = Boolean(
            typeof max_prompt_tokens == "number" &&
                max_prompt_tokens > 0 &&
                usage.prompt_tokens + wrapReserve >= max_prompt_tokens,
        );
        /**
         * A stop is the run's own wrap up: no more work, one turn to say
         * what it did. Read once and kept, so the turn after a dropped call
         * is still the summary.
         */
        stopped ||= Boolean(stop_signal?.aborted);
        const wrap_up: boolean = out_of_steps || out_of_tokens || same_tool.stuck !== null || stopped;
        /**
         * Why the run is wrapping up: its steps, its tokens, or one tool
         * called over and over.
         */
        const wrap_reason = same_tool.stuck ? "stuck" : out_of_steps ? "steps" : "tokens";
        /**
         * The saving turn: only the tools a wrap up has left. Without one
         * of them, or once it had its round, the wrap up is the old one,
         * with no tools at all, so the run always ends.
         */
        const wrap_up_saving =
            wrap_up && !stopped && !used_wrap_turn && saving_turns < WrapUpSavingTurns && wrap_tools.length > 0;
        /**
         * The turn past which nothing is written again. A stopped run keeps
         * its one rewrite: a summary the review faults has to be written
         * once more, or the stop says nothing.
         */
        const final_wrap = wrap_up && !wrap_up_saving && !stopped;

        if (wrap_up && !wrap_up_announced) {
            wrap_up_announced = true;

            if (stopped) {
                /**
                 * A stopped run gets no wrap-up prompt and no worktree
                 * read: it stops where it is and writes what happened.
                 */
                pushUserTurn({ transcript, content: StoppedRunNote });
                await traced({
                    kind: "event",
                    index,
                    name: "stopped",
                    text: "The user stopped this run. It writes what happened so far.",
                });
            }

            if (!stopped) {
                if (incoming_notes?.wrap_up) await takeIncoming({ note: incoming_notes.wrap_up, index, counted: false });

            /**
             * The machine's own account of the work, when the caller has
             * one: the tree says what is on disk, and the run's memory of
             * writing it is what drifts.
             */
            const wrap_note = wrap_up_note ? await Promise.resolve(wrap_up_note()).catch(() => "") : "";

            if (wrap_note) {
                pushUserTurn({ transcript, content: wrap_note });
                await traced({ kind: "event", index, name: "worktree", text: wrap_note });
            }

            pushUserTurn({
                transcript,
                content: wrapUpPrompt({
                    uses: tool_uses,
                    reason: wrap_reason,
                    tool: same_tool.stuck ?? undefined,
                    saving: wrap_up_saving ? save_tools.map((tool) => tool.name) : [],
                    hand_off: wrap_up_saving ? hand_off_tools.map((tool) => tool.name) : [],
                    answer: answer_tools.map((tool) => tool.name),
                }),
            });

            await traced({
                kind: "event",
                index,
                name: "wrap_up",
                text: `${
                    same_tool.stuck
                        ? `Stuck on ${same_tool.stuck.name} (${same_tool.stuck.repeats} calls in a row)`
                        : out_of_steps
                          ? "Out of steps"
                          : "Out of tokens"
                }. ${wrap_tools.length ? `It has one turn left with ${wrap_tools.map((tool) => tool.name).join(", ")}.` : "It has no tool left and must answer now."}`,
            });
            }
        }

        if (wrap_up_saving) saving_turns++;

        const definitions = wrap_up
            ? wrap_up_saving
                ? wrap_definitions
                : answer_definitions
            : closing_only && closing_definitions.length
              ? closing_definitions
              : definitionsNow();

        /**
         * Sized for the model the run is on (or will start on): its own
         * window, less the room its answer needs (`workingContextTokens`),
         * never a fixed share of a guessed one. A provider that says the
         * prompt was too long stops the run with its own message
         * (`isContextOverflowError`), naming the real limit.
         */
        const active_candidate = candidates.find((c) => c.key == prefer_key) || candidates[0];
        const model = active_candidate?.model;

        const working = workingContextTokens({
            context_length: model?.context_length,
            max_output_tokens: model?.max_output_tokens,
            cli: isCliProvider(active_candidate?.provider.kind),
            context_budget,
        });

        /**
         * With a summarizing model picked, the oldest large tool results are
         * condensed first, so the trim below has less to cut (and with none
         * picked this changes nothing).
         */
        const summarized = await summarizeOldToolResults({
            system: run_system,
            transcript,
            working_tokens: working.tokens,
            tools_chars: JSON.stringify(definitions).length,
            summarize,
            signal,
            bot_id,
            workspace_id,
        });

        if (summarized > 0) {
            await traced({
                kind: "event",
                index,
                name: "summarized",
                text: `${summarized} earlier tool result${summarized == 1 ? "" : "s"} condensed by the summarizing model to fit the working context.`,
            });
        }

        const fit = fitTranscriptToContext({
            system: run_system,
            transcript,
            working_tokens: working.tokens,
            tools_chars: JSON.stringify(definitions).length,
        });

        /**
         * The app's own instructions and tool definitions are already past
         * the working context on their own, so nothing trimmable can make
         * room. A run that went on trimmed every tool result of every turn
         * and answered from nothing: stop here and say what the arithmetic
         * is, instead of blinding it (`staticPromptOverBudgetNote`).
         */
        if (fit.over_budget == "static") {
            const note = staticPromptOverBudgetNote({
                working: working.tokens,
                window: working.window,
                assumed: working.assumed,
                base: fit.base,
                system: fit.system_tokens,
                tools: fit.tools_tokens,
            });

            await traced({ kind: "event", index, name: "over_budget", text: note });
            throw new HarnessError({ message: note, fatal: true });
        }

        /**
         * Everything trimmable was trimmed and it still doesn't fit: what is
         * over is what the user wrote, which is never cut. Told once, so it
         * works in pieces and says what it could not reach instead of
         * inventing the rest (`oversizedRequestNote`).
         */
        if (fit.over_budget == "request" && !told_over_budget) {
            told_over_budget = true;

            const note = oversizedRequestNote({
                budget: fit.budget,
                base: fit.base,
                conversation: fit.estimated_tokens - fit.base,
            });

            pushUserTurn({ transcript, content: note });
            await traced({ kind: "event", index, name: "over_budget", text: note });
        }

        /**
         * Trimming leaves no trace: a run that re-reads what it read before
         * is not learning it twice, it is paying for it twice, and it has no
         * way to know the earlier readings were cut (`contextTrimmedNote`).
         */
        if (fit.trimmed > 0) {
            trimmed_turns += 1;

            if (trimmed_turns % AppData.HarnessTrimNoteEvery == 0) {
                const note = contextTrimmedNote({ trimmed: trimmed_turns });

                pushUserTurn({ transcript, content: note });
                await traced({ kind: "event", index, name: "trimmed", text: note });
            }
        }

        const turn_started_at = Date.now();

        let answer: Awaited<ReturnType<typeof generate>>;

        try {
            answer = await generate({
                messages: [{ role: "system", content: run_system }, ...transcript],
                tools: definitions.length ? definitions : undefined,
                candidates,
                prefer_key,
                signal: callSignal(),
                media_cache,
                bot_id,
                workspace_id,
                limits: call_limits,
                on_progress,
            });
        } catch (error) {
            /**
             * The user stopped the run while the model was answering: that
             * call is dropped and the next turn writes what happened.
             */
            if (!stop_signal?.aborted || signal.aborted) throw error;

            stopped = true;
            continue;
        }

        prefer_key = answer.candidate.key;
        usage.prompt_tokens += answer.usage?.prompt_tokens || (unattended ? fit.estimated_tokens : 0);
        usage.completion_tokens += answer.usage?.completion_tokens || 0;
        usage.cost += answer.usage?.cost || 0;

        /**
         * Only the tools this turn offered: at the wrap up that is the
         * saving ones, and on the last turn only the answer tool, which is
         * the one way a required closing message still goes out.
         */
        const offered = wrap_up
            ? wrap_up_saving
                ? answer.tool_calls
                : answer.tool_calls.filter((call) => answer_tools.some((tool) => tool.name == call.name))
            : answer.tool_calls;
        const tool_calls = offered.filter((call) => !wrap_up || wrap_tools.some((tool) => tool.name == call.name));
        const reply_call = tool_calls.filter((call) => call.name === SendReplyToolName).at(-1);
        const reply_status = reply_call ? replyStatusFromCall({ call: reply_call }) : undefined;
        const call_text = reply_call ? replyTextFromCall({ call: reply_call }) : undefined;

        /**
         * Whichever the model wrote more fully is the answer: a lead-in
         * beside a full `send_reply.message` is not it, and neither is a
         * stub in the call beside a written answer.
         */
        if (call_text && call_text.length > (answer.text?.trim() || "").length) {
            answer.text = call_text;
        }

        /**
         * What the app would never show as its own word comes out before
         * anything reads the answer: a setting pill that leads nowhere and a
         * record line this run's tools don't support are text, and sending
         * the whole answer back for one costs a rewrite and, on the third,
         * the answer (`sanitizeAnswerText`).
         */
        if (answer.text) answer.text = sanitizeAnswerText({ text: answer.text });

        /**
         * A saving turn that reached for anything else is told what it has
         * left, and gets that one round again (never more, so the run
         * ends).
         */
        if (wrap_up_saving && answer.tool_calls.length && !tool_calls.length) {
            /**
             * Traced before the note, like the stray-call turn below: the run
             * did call these, and a debug view that skipped the turn showed a
             * wrap up with nothing in it.
             */
            await traceTurn({ index, answer, calls: answer.tool_calls, started_at: turn_started_at });

            pushUserTurn({
                transcript,
                content: `Only ${wrap_tools.map((tool) => tool.name).join(" and ")} can still be called in this run. Nothing else you call will run. Save the report or deliverable with one of them, or answer with what you have.`,
            });
            continue;
        }

        /**
         * On the last turn only the answer tool is offered: a call for
         * anything else beside it would never run, and the message could say
         * it did. The call and that turn's message are dropped, and the turn
         * is told once what is left.
         */
        const stray_calls =
            wrap_up && !wrap_up_saving && !stopped && answer_tools.length > 0
                ? answer.tool_calls.filter((call) => !answer_tools.some((tool) => tool.name == call.name))
                : [];

        if (stray_calls.length) {
            /**
             * The dropped turn is traced before it goes: it is the one that
             * ended the run, and a debug view that left it out showed a run
             * failing with nothing after its last tool (job 687).
             */
            await traceTurn({ index, answer, calls: answer.tool_calls, started_at: turn_started_at });

            if (!told_stray_call && !out_of_tokens) {
                told_stray_call = true;
                pushUserTurn({ transcript, content: closingToolGoneNote });
                await traced({
                    kind: "event",
                    index,
                    name: "closing_failed",
                    text: `Only ${answer_tools.map((tool) => tool.name).join(" and ")} can end this run, and this turn called ${stray_calls.map((call) => call.name).join(", ")} instead, so it has one more turn to write the message.`,
                });
                continue;
            }

            await traced({ kind: "event", index, name: "closing_failed", text: closingToolGoneNote });

            return {
                text: "",
                review_note: closingToolGoneNote,
                messages: transcript,
                steps: index + 1,
                candidate: answer.candidate,
                usage,
                tool_uses,
            };
        }

        transcript.push({
            role: "assistant",
            content: answer.text,
            ...(tool_calls.length ? { tool_calls } : {}),
            ...(answer.reasoning_details?.length ? { reasoning_details: answer.reasoning_details } : {}),
        });

        await onStep?.({
            index,
            text: answer.text,
            tool_calls,
            candidate: answer.candidate,
        });

        await traceTurn({ index, answer, calls: tool_calls, started_at: turn_started_at });

        /**
         * An answer the user wrote past is drafted again. Not on the wrap
         * up: the run is out of steps, and a later reply picks them up.
         * A rewrite the review is still waiting on is checked first: taking
         * in a new message here would skip the check the send-back exists for.
         */
        if (
            !tool_calls.length &&
            !wrap_up &&
            !review_pending &&
            (await takeIncoming({ note: incoming_notes?.redraft || RedraftNote, index }))
        ) {
            await traced({
                kind: "event",
                index,
                name: "redraft",
                text: "The user wrote again before this answer went out, so it was written again with that in mind.",
            });
            continue;
        }

        /**
         * A required closing answer is never prose alone: text without
         * `send_reply` is a draft. Told a bounded number of times
         * (`AppData.HarnessReplyDraftsMax`), the second time with only the
         * closing tools on offer (`closing_only`). Past that, the draft is
         * read as `send_reply` with status "done" and goes through the same
         * checks a sent message does (`sendDraftAsDone`): a finished answer
         * the review passes is sent, and one that promises work, names a
         * dead ref or stops mid-table fails as before, so no promise the
         * app never queued becomes a message (job 893 lost a right answer
         * written three times).
         */
        if (require_closing_answer && !tool_calls.length) {
            if (!final_wrap && reply_drafts < AppData.HarnessReplyDraftsMax) {
                const note = reply_drafts > 0 ? replyDraftRepeatNote : replyDraftNote;

                reply_drafts += 1;
                draft_text = answer.text || "";
                card_text = "";
                if (reply_drafts > 1) closing_only = true;
                pushUserTurn({ transcript, content: note });
                await traced({ kind: "event", index, name: "reply_draft", text: note });
                continue;
            }

            const draft = (answer.text || "").trim();

            if (draft && !stopped && review) {
                const unfinished = unfinishedAnswerText({ text: draft });

                if (unfinished) {
                    return {
                        text: "",
                        review_note: unfinished,
                        messages: transcript,
                        steps: index + 1,
                        candidate: answer.candidate,
                        usage,
                        tool_uses,
                    };
                }

                const check = await checkAnswer({ text: draft, index, status: "done", final: true });
                let sent = check.verdict === "passed" ? draft : "";

                if (!sent) {
                    const repaired = repairAnswerText({ text: draft });

                    if (repaired.changed && repaired.text) {
                        const recheck = await checkAnswer({ text: repaired.text, index, status: "done", final: true });

                        if (recheck.verdict === "passed") {
                            sent = `${repaired.text}\n\n${repairedAnswerNote}`;
                        }
                    }
                }

                if (sent) {
                    await traced({
                        kind: "event",
                        index,
                        name: "draft_sent",
                        text: "The message was written without send_reply after every reminder. It passed the app's checks as a finished answer, so it went out with status done.",
                    });

                    return {
                        text: sent,
                        messages: transcript,
                        steps: index + 1,
                        candidate: answer.candidate,
                        usage,
                        tool_uses,
                        status: "done",
                    };
                }

                if (check.verdict === "refused") {
                    return {
                        text: "",
                        review_note: check.note,
                        messages: transcript,
                        steps: index + 1,
                        candidate: answer.candidate,
                        usage,
                        tool_uses,
                    };
                }
            }

            return {
                text: "",
                review_note: replyDraftNote,
                messages: transcript,
                steps: index + 1,
                candidate: answer.candidate,
                usage,
                tool_uses,
            };
        }

        if (!tool_calls.length && (!wrap_up || review_pending)) {
            review_pending = false;

            const check = await checkAnswer({ text: answer.text || "", index, final: final_wrap });

            if (check.verdict === "refused") {
                /**
                 * A fault the app can take out is taken out instead of the
                 * whole answer: what is left is what the tools support, said
                 * to be part of the answer, so three faults no longer cost a
                 * user an answer that was right.
                 */
                const repaired = repairAnswerText({ text: answer.text || "" });

                if (repaired.changed && repaired.text) {
                    /**
                     * The repair only takes out claims of work under way; a
                     * dead file or task ref it leaves behind would still ship
                     * (M3). So the repaired text is checked again, and goes
                     * out only once the app's record supports all of it.
                     */
                    const recheck = await checkAnswer({ text: repaired.text, index, final: final_wrap });

                    if (recheck.verdict === "passed") {
                        await traced({
                            kind: "event",
                            index,
                            name: "repaired",
                            text: repairedAnswerNote,
                        });

                        return {
                            text: `${repaired.text}\n\n${repairedAnswerNote}`,
                            messages: transcript,
                            steps: index + 1,
                            candidate: answer.candidate,
                            usage,
                            tool_uses,
                        };
                    }
                }

                return {
                    text: "",
                    review_note: check.note,
                    messages: transcript,
                    steps: index + 1,
                    candidate: answer.candidate,
                    usage,
                    tool_uses,
                };
            }

            if (check.verdict === "sent_back") {
                /**
                 * The answer is being written again, so nothing held from
                 * the refused one may go out in its place: a draft or a
                 * card's sentence re-sent unchanged is a fault again, and
                 * three of those cost the user the answer (session 146).
                 * The reminder flag goes with it, so the rewrite can be
                 * told to write beside the call once more.
                 */
                draft_text = "";
                card_text = "";
                failed_card_text = "";
                told_closing_text = false;
                continue;
            }

            /**
             * A wrap-up rewrite the review let through is the answer. The
             * turn below is the ordinary wrap up, which a pending review
             * must not fall into and be checked a second time.
             */
            if (wrap_up) {
                const said = (answer.text || "").trim();

                return {
                    text: said || (stopped ? "" : `I ran out of steps before I could finish.`),
                    messages: transcript,
                    steps: index + 1,
                    candidate: answer.candidate,
                    usage,
                    tool_uses,
                };
            }
        }

        if (!tool_calls.length) {
            /**
             * Whitespace alone is no answer: it would land as an empty bubble
             * (`run-bot-reply` treats it as none and fails with a reason).
             */
            const said = (answer.text || "").trim();

            return {
                text: said || (wrap_up && !stopped ? `I ran out of steps before I could finish.` : ""),
                messages: transcript,
                steps: index + 1,
                candidate: answer.candidate,
                usage,
                tool_uses,
            };
        }

        if (wrap_up_saving) used_wrap_turn = true;

        const shown: { tool_name: string; images: HarnessToolImage[] }[] = [];

        /**
         * A call the stop cut off takes the rest of the turn with it: the
         * summary is the next turn, not this one.
         */
        let broke_for_stop = false;

        for (const call of tool_calls) {
            const repeat_key = repeatToolCallKey({ call });
            const remembered = repeat_key ? repeated_reads.get(repeat_key) : undefined;
            /**
             * A read answered from a step is answered only while its output
             * is still in the prompt: trimming cut it down to its two ends
             * (`fitTranscriptToContext`), which no longer holds what the run
             * was reading. Pointing at it then made the model retry the same
             * call until the token budget ran out.
             */
            const already_read = remembered && transcript.includes(remembered.message) ? remembered.step : undefined;
            const call_key = toolCallKey({ call });
            const failed_before = call_key ? failed_calls.get(call_key) : undefined;
            const give_up =
                failed_before !== undefined && failed_before.attempts > AppData.HarnessSameFailureRetries;

            let result: ToolCallResult;

            try {
                result =
                    already_read !== undefined
                        ? {
                              text: alreadyRanToolNote({ name: call.name, step: already_read }),
                              images: [],
                              duration_ms: 0,
                              ok: true,
                          }
                        : give_up
                          ? {
                                text: failedToolCallNote({
                                    name: call.name,
                                    step: failed_before.step,
                                    attempts: failed_before.attempts,
                                    error: failed_before.error,
                                }),
                                images: [],
                                duration_ms: 0,
                                ok: false,
                            }
                          : await runToolCall({ call, tools: run_tools, signal: callSignal() });
            } catch (error) {
                /**
                 * The user stopped the run while this call ran: it stops
                 * here, and every call of the turn still gets an answer so
                 * the conversation stays valid. The next turn says what
                 * happened.
                 */
                if (!stop_signal?.aborted || signal.aborted) throw error;

                for (const cut of tool_calls.slice(tool_calls.indexOf(call))) {
                    transcript.push({
                        role: "tool",
                        tool_call_id: cut.id,
                        content: "The user stopped this call.",
                    });
                }

                stopped = true;
                broke_for_stop = true;
                break;
            }

            const { images } = result;
            const ok = result.ok;

            /**
             * A very long command output is condensed as it arrives when a
             * summarizing model is picked, so the run doesn't carry it in
             * every later turn. Not kept for repeat answers: the same call
             * again runs for real (the note says to narrow it), since an
             * answer pointing back at a summary would never show the text.
             */
            const condensed =
                already_read === undefined && !give_up
                    ? await summarizeToolResult({
                          name: call.name,
                          unattended,
                          arguments: call.arguments,
                          text: result.text,
                          ok,
                          summarize,
                          signal,
                          bot_id,
                          workspace_id,
                      })
                    : null;
            let content = condensed ?? result.text;
            if (ok && call.name === "computer_edit_file") {
                const path = result.text.match(/^Edited (.+) \(/)?.[1];
                if (path) {
                    const count = (edits.get(path) ?? 0) + 1;
                    edits.set(path, count);
                    if (count === 3 || count % 8 === 0) {
                        content += "\nYou have edited this file repeatedly. Batch the remaining changes in one script, verify the result once, then finish.";
                    }
                }
            }

            /**
             * A deferred tool called without loading it ran all the same;
             * it stays loaded from here on.
             */
            if (defer && deferrable.some((tool) => tool.name == call.name) && !loaded.includes(call.name)) {
                loaded.push(call.name);
            }

            tool_uses.push({ name: call.name, ok });

            /**
             * The same tool over and over, answering the same thing, gets
             * the run nowhere: it stops and reports at the wrap up
             * (`AppData.HarnessStuckToolRepeats`).
             */
            const previous = same_tool.last;
            const repeats =
                previous && previous.name == call.name && previous.answer == content ? previous.count + 1 : 1;

            same_tool.last = { name: call.name, answer: content, count: repeats };
            if (!same_tool.stuck && repeats >= AppData.HarnessStuckToolRepeats) {
                same_tool.stuck = { name: call.name, repeats };
            }

            await traced({
                kind: "tool",
                index,
                name: call.name,
                arguments: call.arguments,
                result: content,
                ok,
                images: images.length,
                duration_ms: result.duration_ms,
                repeat_of: (give_up ? failed_before.step : already_read) ?? null,
            });

            // The tool supplied the failure report. No further calls, even in this batch.
            if (result.blocked_message) {
                transcript.push({ role: "tool", tool_call_id: call.id, content });
                for (const skipped of tool_calls.slice(tool_calls.indexOf(call) + 1)) {
                    transcript.push({
                        role: "tool",
                        tool_call_id: skipped.id,
                        content: "Skipped because the previous call blocked the run.",
                    });
                }
                return {
                    text: result.blocked_message,
                    status: "blocked",
                    messages: transcript,
                    steps: index + 1,
                    candidate: answer.candidate,
                    usage,
                    tool_uses,
                };
            }

            if (!repeat_key) {
                repeated_reads.clear();
            } else if (already_read === undefined) {
                if (!ok) repeated_reads.delete(repeat_key);
                else if (remembered) repeated_reads.delete(repeat_key);
            }

            if (give_up) {
                failed_calls.set(call_key!, { ...failed_before, attempts: failed_before.attempts + 1 });
            } else if (!ok) {
                if (call_key) {
                    const earlier = failed_calls.get(call_key);

                    failed_calls.set(call_key, {
                        step: earlier?.step ?? index,
                        attempts: (earlier?.attempts ?? 0) + 1,
                        error: earlier?.error ?? clipFailure({ text: content }),
                    });
                }
            } else if (!call_key || !isRepeatableTool({ name: call.name })) {
                failed_calls.clear();
            }

            const tool_message: HarnessMessage = { role: "tool", tool_call_id: call.id, content };

            transcript.push(tool_message);

            if (repeat_key && already_read === undefined && ok && condensed === null) {
                repeated_reads.set(repeat_key, { step: index, message: tool_message });
            }

            if (images.length) shown.push({ tool_name: call.name, images });
        }

        if (broke_for_stop) continue;

        /**
         * An answer that called a card is the whole reply: the question
         * waits for the user, and what comes next was just offered. Going on
         * would send the next turn's short line in its place, since the reply
         * is only the run's last message (`ClosingToolNames`). A turn that
         * called nothing at all is still a whole answer (the check below).
         */
        const called_card = tool_calls.some((call) => isClosingTool({ name: call.name }));
        const called_send_reply = tool_calls.some((call) => call.name === SendReplyToolName);
        /**
         * A closing turn is `send_reply` plus the cards that belong under
         * that answer, and nothing else. `ask_user` and `suggest_next_steps`
         * are closing tools, so they share the turn. A research tool beside
         * `send_reply` is still mixed: its result arrives after the message,
         * and the message would describe work the turn had not finished.
         */
        const closing = tool_calls.every((call) => isClosingTool({ name: call.name }));
        /**
         * A required closing answer needs `send_reply` itself, not just any
         * closing call: a card alone says what to ask, never that work is
         * running, and the status it declares is what the review reads.
         */
        const closing_required = !require_closing_answer || called_send_reply;
        /**
         * Only a closing call the tool refused is a failure: it put nothing
         * up, and a message written as if it had points at a card no one can
         * see. A turn that did other work beside a card it created is mixed,
         * not failed - saying "the card was not created" there sent the model
         * to ask again, which the once-per-run guard refuses, and the same
         * note looped for the whole budget (H1).
         */
        const closing_uses = (tool_calls.length ? tool_uses.slice(-tool_calls.length) : []).filter((use) =>
            isClosingTool({ name: use.name }),
        );
        const failed_closing = closing_uses.filter((use) => !use.ok);
        const closing_failed = failed_closing.length > 0;
        /**
         * Which closing call failed decides the note. A card the tool refused
         * (`suggest_next_steps` over its length cap) is not `send_reply`
         * failing: its message is kept, and telling the model the send did not
         * go through sent it re-writing the answer for nothing (job 699, three
         * turns and a `closing_failed` trace against the wrong tool).
         */
        const send_reply_failed = failed_closing.some((use) => use.name === SendReplyToolName);
        const failed_cards = failed_closing.filter((use) => use.name !== SendReplyToolName).map((use) => use.name);
        /**
         * A card refused in a turn with no `send_reply` is the card's
         * failure, not the send's: telling the model "send_reply did not go
         * through" there hid the schema error it had to fix (job 694, three
         * turns on `ask_user`'s options).
         */
        const closing_failed_note = send_reply_failed
            ? replyClosingFailedNote
            : called_send_reply
              ? replyCardFailedNote({ tools: failed_cards })
              : require_closing_answer
                ? replyCardOnlyFailedNote({ tools: failed_cards })
                : closingFailedNote;
        const closing_worked = closing && !closing_failed && closing_required;
        /**
         * The message this turn wrote beside the call. An earlier draft is
         * not filled in: the model spent its stop on that draft, and the
         * next turn only stamped `send_reply` on it, so a cut-off scan went
         * out with no follow-up. The draft is offered once, after the model
         * has been told to write it again and still sent nothing, and only
         * when that draft is a finished message.
         */
        const written_text = (answer.text || call_text || "").trim();
        /**
         * A card is never paired with an older sentence: the card asked
         * something, and the draft was about something else. Filling it in
         * would put "I checked the date rules." under "Which date rule?".
         */
        const asked_something = tool_calls.some(
            (call) => call.name !== SendReplyToolName && isClosingTool({ name: call.name }),
        );
        /**
         * The sentence a card turn wrote is the one that card belongs under,
         * so it is held for the `send_reply` that closes it, whether that
         * turn is the next one or shares the card. No second reminder is
         * needed: the loop already asked for the call, not the message. An
         * earlier draft is not held that way: it was about something else,
         * and pairing it with "Which date rule?" put "I checked the date
         * rules." under it.
         */
        const card_went_up = asked_something && closing && !closing_failed;

        /**
         * A refused card keeps the message written beside it for the turn
         * that puts the card up; a turn that drops the card (no card call)
         * never gets it, since it pointed at a card that isn't there.
         */
        if (asked_something && closing_failed && written_text) {
            failed_card_text = written_text;
        }

        if (card_went_up && !written_text && !card_text.trim() && failed_card_text.trim()) {
            card_text = failed_card_text;
        }

        if (card_went_up) failed_card_text = "";

        /**
         * The card is up after refusals spent the retries: one more turn for
         * `send_reply`, since the run made the progress the bound is there to
         * demand (job 694 put its card up on the third try and then failed).
         */
        if (card_went_up && card_refused && !called_send_reply) {
            closing_retries = Math.min(closing_retries, AppData.MaxClosingRetries - 1);
            card_refused = false;
        }

        if (asked_something && closing_failed) card_refused = true;

        const carry_card = Boolean(card_text.trim()) && !unfinishedAnswerText({ text: card_text });
        const carry_draft =
            told_closing_text && !asked_something && !unfinishedAnswerText({ text: draft_text });
        const message_text = written_text || (carry_card ? card_text : carry_draft ? draft_text : "");

        if (called_card && (closing_failed || !closing || !closing_required)) {
            /**
             * A turn that put a card up and wrote the message beside it, but
             * ended without `send_reply`, has written the reply: the next
             * turn is asked for the call, not the whole message again.
             */
            if (closing && !closing_failed && !called_send_reply && written_text) {
                card_text = written_text;
            }
            /**
             * Bounded: past the retries a card-only turn ends on the answer
             * it wrote, reviewed like any reply, rather than looping on a
             * card it can't put up. A required closing message is refused
             * instead: without `send_reply` there is no honest message.
             */
            if (closing_retries >= AppData.MaxClosingRetries || final_wrap) {
                if (require_closing_answer) {
                    return {
                        text: "",
                        review_note: closing_failed
                            ? closing_failed_note
                            : !closing
                              ? replyClosingMixedNote
                              : replyClosingRequiredNote,
                        messages: transcript,
                        steps: index + 1,
                        candidate: answer.candidate,
                        usage,
                        tool_uses,
                    };
                }

                const check = await checkAnswer({ text: answer.text || "", index, final: final_wrap });

                return {
                    text: check.verdict === "refused" ? "" : answer.text || "",
                    ...(check.verdict === "refused" ? { review_note: check.note } : {}),
                    messages: transcript,
                    steps: index + 1,
                    candidate: answer.candidate,
                    usage,
                    tool_uses,
                };
            }

            closing_retries++;

            const note = closing_failed
                ? closing_failed_note
                : !closing
                  ? called_send_reply
                      ? replyClosingMixedNote
                      : closingMixedNote
                  : replyClosingRequiredNote;
            const name = closing_failed ? "closing_failed" : !closing ? "closing_mixed" : "closing_required";

            pushUserTurn({ transcript, content: note });
            await traced({ kind: "event", index, name, text: note });
            continue;
        }

        /**
         * A card with nothing beside it answers nothing, and the run would
         * go on to work on the very thing it just asked about. Told once,
         * and the run ends on the sentence it writes (`closingNoTextNote`).
         */
        if (closing_worked && called_card && !message_text.trim()) {
            const no_text_note = called_send_reply ? replyNoTextNote : closingNoTextNote;

            if (!told_closing_text && !final_wrap) {
                told_closing_text = true;
                pushUserTurn({ transcript, content: no_text_note });
                await traced({ kind: "event", index, name: "closing_no_text", text: no_text_note });
                continue;
            }

            return {
                text: "",
                review_note: no_text_note,
                messages: transcript,
                steps: index + 1,
                candidate: answer.candidate,
                usage,
                tool_uses,
            };
        }

        if (closing_worked && message_text) {
            /**
             * Checked before it goes out, as any reply is: a note comes
             * back and the answer is written again (the card stays on the
             * reply, its ref is already recorded). A draft carried after
             * the one reminder is said so, so the debug view shows why an
             * earlier turn's text went out.
             */
            if (!written_text && message_text) {
                await traced({
                    kind: "event",
                    index,
                    name: "draft_carried",
                    text: carry_card
                        ? "The message was written beside a card in an earlier turn. send_reply had no text beside it after one reminder, so that message went out with the card under it."
                        : "The message was written in an earlier turn. send_reply had no text beside it after one reminder, so that finished draft went out.",
                });
            }

            const unfinished = unfinishedAnswerText({ text: message_text });

            if (unfinished) {
                if (!told_unfinished && !final_wrap) {
                    told_unfinished = true;
                    draft_text = "";
                    card_text = "";
                    pushUserTurn({ transcript, content: unfinished });
                    await traced({ kind: "event", index, name: "unfinished", text: unfinished });
                    continue;
                }

                return {
                    text: "",
                    review_note: unfinished,
                    messages: transcript,
                    steps: index + 1,
                    candidate: answer.candidate,
                    usage,
                    tool_uses,
                };
            }

            const final_turn = final_wrap;
            const check = await checkAnswer({ text: message_text, index, status: reply_status, final: final_turn });

            if (check.verdict === "refused") {
                const repaired = repairAnswerText({ text: message_text });

                if (repaired.changed && repaired.text) {
                    // Checked again, as the reply path is: a dead ref the
                    // repair leaves behind must not ship (M3).
                    const recheck = await checkAnswer({ text: repaired.text, index, status: reply_status, final: final_turn });

                    if (recheck.verdict === "passed") {
                        await traced({
                            kind: "event",
                            index,
                            name: "repaired",
                            text: repairedAnswerNote,
                        });

                        return {
                            text: `${repaired.text}\n\n${repairedAnswerNote}`,
                            messages: transcript,
                            steps: index + 1,
                            candidate: answer.candidate,
                            usage,
                            tool_uses,
                            status: stopped ? "done" : reply_status,
                        };
                    }
                }

                return {
                    text: "",
                    review_note: check.note,
                    messages: transcript,
                    steps: index + 1,
                    candidate: answer.candidate,
                    usage,
                    tool_uses,
                };
            }

            if (check.verdict === "sent_back") {
                /**
                 * Nothing held from the refused message may go out in its
                 * place, and the reminder flag goes with it so the rewrite
                 * can be asked for the text beside the call once more.
                 */
                draft_text = "";
                card_text = "";
                failed_card_text = "";
                told_closing_text = false;
                continue;
            }

            return {
                text: message_text,
                messages: transcript,
                steps: index + 1,
                candidate: answer.candidate,
                usage,
                tool_uses,
                status: stopped ? "done" : reply_status,
            };
        }

        /**
         * Screenshots and other tool images follow the results in a user
         * turn. A model that sees gets them as they are when the text
         * setting allows it (`textSeesImages`); otherwise `generateText`
         * has them read first.
         */
        supersedeToolOutputs({ transcript });

        if (shown.length) {
            pushUserTurn({ transcript, content: toolImagesTurn({ shown }) });
            dropOldToolImages({
                transcript,
                keep: AppData.HarnessToolImagesKept,
                cache: media_cache,
            });
        }

        await takeIncoming({ note: incoming_notes?.working || IncomingMessagesNote, index });

        /**
         * The run wrote for the user and then carried on: that message never
         * goes out, and a run that doesn't know it ends with the tail of an
         * answer it already wrote. Told once, with the message still in the
         * transcript to write again.
         */
        if (!told_answer_lost && answer.text) {
            told_answer_lost = true;

            pushUserTurn({ transcript, content: answerNotSentNote });
            await traced({ kind: "event", index, name: "answer_not_sent", text: answerNotSentNote });
        }

        /**
         * What this turn spent: past the budget, the wrap up says it better
         * (`wrapUpPrompt`) than either note below.
         */
        const spent_out =
            typeof max_prompt_tokens == "number" && max_prompt_tokens > 0 && usage.prompt_tokens + wrapReserve >= max_prompt_tokens;

        /**
         * Something produced, or a quarter of the budget gone without it:
         * said before the steps are nearly out, so a run still has room to
         * land the work rather than reporting on it. A run that has written
         * anything at all is left alone; one that landed its work through a
         * shell says so (`commitEarlyNote`).
         */
        if (tool_uses.some((used) => used.ok && isWritingTool({ name: used.name }))) told_to_commit = true;

        if (!told_to_commit && !spent_out && usage.prompt_tokens >= commits_at) {
            told_to_commit = true;

            const note = commitEarlyNote({ spent: usage.prompt_tokens, of: max_prompt_tokens as number });

            pushUserTurn({ transcript, content: note });
            await traced({ kind: "event", index, name: "commit_early", text: note });
        }

        /**
         * Steps left before the wrap up, once the next turn is taken.
         * An unlimited run is never told it's nearly out: it has no budget
         * to be near the end of.
         */
        const left = step_ceiling - (index + 1);

        if (!warned_steps && !isUnlimitedLimit(max_steps) && left <= warn_at) {
            warned_steps = true;
            pushUserTurn({ transcript, content: stepsLowNote({ left }) });
            await traced({ kind: "event", index, name: "steps_low", text: stepsLowNote({ left }) });
        }

        /**
         * Half the token budget gone, once: every further turn resends this
         * whole conversation, so what the run does next is paid for out of
         * the answer. Skipped when the turn just spent the budget out: the
         * wrap up says it better (`wrapUpPrompt`).
         */
        if (!warned_tokens && !spent_out && usage.prompt_tokens >= tokens_warn_at) {
            warned_tokens = true;

            const tokens_left = (max_prompt_tokens as number) - usage.prompt_tokens;

            pushUserTurn({ transcript, content: tokensLowNote({ left: tokens_left }) });
            await traced({ kind: "event", index, name: "tokens_low", text: tokensLowNote({ left: tokens_left }) });
        }
    }

    throw new Error(`Unreachable: the text loop ended without an answer.`);

    /**
     * Adds what the user wrote since the last look, after `note`. True when
     * there was anything. `counted` says whether the run will answer what it
     * read: the wrap up writes the answer it already had to, so a message
     * taken in there is left for its own reply (`run-bot-reply`), not marked
     * answered by an answer written before it arrived.
     */
    async function takeIncoming({ note, index, counted = true }: { note: string; index: number; counted?: boolean }) {
        const turns = (await incoming?.({ counted })) || [];
        const user_turns = turns.filter((turn) => turn.role == "user");

        if (!user_turns.length) return false;

        pushUserTurn({ transcript, content: note });

        for (const turn of user_turns) {
            pushUserTurn({ transcript, content: turn.content });
        }

        await traced({
            kind: "event",
            index,
            name: "incoming",
            text: user_turns
                .map((turn) => (typeof turn.content == "string" ? turn.content : ""))
                .filter(Boolean)
                .join("\n\n"),
        });

        return true;
    }
}

/**
 * Characters of a failure a repeated call's note keeps: a failing command
 * can print a whole traceback, and the note is resent with every turn
 * after it.
 */
const FailureNoteChars = 400;

/**
 * The error a repeated call's note reuses, cut to `FailureNoteChars`.
 */
const clipFailure = ({ text }: { text: string }) =>
    text.length <= FailureNoteChars ? text : `${text.slice(0, FailureNoteChars)}...`;
