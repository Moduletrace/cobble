import type { BotTraceJob, BotTraceRow, MessageDetailsCall } from "@/src/types";

type Params = {
    /**
     * The message's model calls, in the order they were made.
     */
    calls: MessageDetailsCall[];
    /**
     * The runs behind the message, as the trace read them.
     */
    jobs: BotTraceJob[];
};

type TurnMetadata = {
    index?: number;
    usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
};

function readMetadata({ entry }: { entry: BotTraceRow }): TurnMetadata {
    if (!entry.metadata) return {};

    try {
        const parsed = JSON.parse(entry.metadata);

        return parsed && typeof parsed == "object" ? (parsed as TurnMetadata) : {};
    } catch {
        return {};
    }
}

/**
 * The entries of the step a turn belongs to: the turn, the loop's events
 * just before it (a trim, the budget; never a tool, which follows its own
 * turn), and its tool calls and events after
 * it, up to the next turn. Walked from the turn rather than collected by
 * `index` alone, since a retried attempt counts its steps from the start
 * again.
 */
function stepEntries({ traces, at }: { traces: BotTraceRow[]; at: number }) {
    const turn = traces[at];

    if (!turn) return [];

    const index = readMetadata({ entry: turn }).index;
    const same = (entry?: BotTraceRow) =>
        Boolean(entry) && entry?.kind != "turn" && readMetadata({ entry: entry as BotTraceRow }).index == index;
    let start = at;
    let end = at;

    while (traces[start - 1]?.kind == "event" && same(traces[start - 1])) start--;
    while (same(traces[end + 1])) end++;

    return traces.slice(start, end + 1);
}

/**
 * Which traced step each model call was: a call's usage row and its turn's
 * trace record the same tokens from the same answer, so a text call is
 * paired with the first turn not yet taken whose prompt and completion
 * tokens agree. Calls that were no turn (an image reading, a session's
 * title, a plan) and calls whose trace was pruned are left out.
 */
export default function callTurnEntries({ calls, jobs }: Params): Record<number, BotTraceRow[]> {
    const turns = jobs.flatMap((job) =>
        job.traces.flatMap((entry, at) => {
            if (entry.kind != "turn") return [];

            const usage = readMetadata({ entry }).usage;

            return [
                {
                    traces: job.traces,
                    at,
                    prompt: usage?.prompt_tokens ?? 0,
                    completion: usage?.completion_tokens ?? 0,
                },
            ];
        }),
    );
    const taken = new Set<number>();
    const entries: Record<number, BotTraceRow[]> = {};

    for (const call of calls) {
        if (call.harness != "text") continue;

        const found = turns.findIndex(
            (turn, position) =>
                !taken.has(position) &&
                turn.prompt == call.prompt_tokens &&
                turn.completion == call.completion_tokens,
        );

        const turn = turns[found];

        if (!turn) continue;

        taken.add(found);
        entries[call.id] = stepEntries({ traces: turn.traces, at: turn.at });
    }

    return entries;
}
