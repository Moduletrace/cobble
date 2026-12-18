import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { lazy, Suspense } from "react";
import { twMerge } from "tailwind-merge";
import { ArrowRight, Bug } from "lucide-react";
import { BotGettingMessageStatusLine } from "@/src/dict/bot-queue-dict";
import type { BotWithLastMessage, PagePropsType } from "@/src/types";
import conversationHref from "@/src/utils/conversation-href";
import type { BotBusyState } from "../(utils)/bot-busy-state";
import BotPanelTrigger from "./bot-panel-trigger";
import StopBotButton from "./stop-bot-button";

/**
 * The debug strip is its own chunk: most conversations never open it, and
 * the page's first load is what the bundle budget is about.
 */
const TracePanel = lazy(() => import("./trace-panel"));

type Props = {
    bot: BotWithLastMessage;
    status: BotBusyState;
    /**
     * The latest step of the bot's active task.
     */
    progress?: string | null;
    /**
     * The latest step of the reply running in this conversation.
     */
    reply_progress?: string | null;
    /**
     * The crew request the bot is answering for the user: its answer runs in
     * a hidden session, so this is the only sign of it in the thread.
     */
    answer_ask?: PagePropsType["answer_ask"];
    /**
     * The session's id: the debug logs read the run it's working on.
     */
    session_id?: number | null;
    /**
     * The debug logs are open under the row. The conversation keeps that,
     * remembered per user.
     */
    debug_open?: boolean;
    /**
     * Shows or hides the debug logs under the row.
     */
    on_toggle_debug?: () => void;
};

/**
 * Under the last message while the bot is getting a just-sent message,
 * working on a reply or a task (or waiting for a model or its computer), so
 * slow work doesn't look like none. A task or a reply shows its latest step.
 * When this thread is idle, a running session's card supplies the step
 * and the row opens that session's logs. Stop still stops the bot's work
 * across all of the user's sessions.
 */
export default function BotThinkingRow({
    bot,
    status,
    progress,
    reply_progress,
    answer_ask,
    session_id,
    debug_open,
    on_toggle_debug,
}: Props) {
    const name = bot.name || "The bot";
    const { waiting, getting, thinking, working, answering, other_session_id, busy, stoppable } = status;

    if (!busy) return null;

    const trace_session_id = other_session_id ?? session_id;
    const requester = answer_ask?.requester_name;
    const place = answer_ask?.workspace_name;
    const label = other_session_id
        ? `${name} is working in another session…`
        : getting
          ? `${name} is ${BotGettingMessageStatusLine.toLowerCase()}…`
          : answering
            ? `${name} is answering ${requester ? `${requester}'s` : "a"} request${place ? ` in ${place}` : ""}…`
            : thinking
              ? `${name} is thinking…`
              : working
                ? `${name} is working…`
                : `${bot.status_line}…`;
    const detail = working ? progress : thinking ? reply_progress : null;

    return (
        <Stack className="w-full gap-0! items-stretch">
            <Row role="status" className="w-full gap-3! flex-nowrap items-center">
                <BotPanelTrigger
                    bot={{ ...bot, face: waiting ? "asleep" : "working" }}
                    size={28}
                />
                <Stack className="min-w-0 grow gap-0! items-start">
                    <Span className="text-sm leading-5 text-ink-secondary animate-pulse motion-reduce:animate-none">
                        {label}
                    </Span>
                    {detail ? (
                        <Span className="w-full text-xs leading-4 text-ink-secondary truncate">
                            {detail}
                        </Span>
                    ) : null}
                </Stack>
                {answering && answer_ask?.session_id && answer_ask.session_id != Number(session_id) ? (
                    <Button
                        title={
                            place
                                ? `Open the request in ${place}`
                                : "Open the conversation the request is running in"
                        }
                        type="button"
                        size="smaller"
                        variant="ghost"
                        color="text"
                        href={conversationHref({
                            bot_id: Number(bot.id),
                            workspace_id: answer_ask.workspace_id ?? null,
                            session_id: answer_ask.session_id,
                        })}
                        className="shrink-0 gap-1! px-2! text-ink-secondary dark:text-ink-secondary hover:text-ink hover:dark:text-ink hover:bg-sunken hover:dark:bg-sunken rounded-default transition-colors duration-[var(--m-fast)] focus-visible:ring-2 focus-visible:ring-ink"
                    >
                        Open
                        <ArrowRight size={12} aria-hidden />
                    </Button>
                ) : null}
                {on_toggle_debug ? (
                    <Button
                        title={debug_open ? "Hide the debug logs" : "Show the debug logs"}
                        aria-label={debug_open ? "Hide the debug logs" : "Show the debug logs"}
                        aria-pressed={Boolean(debug_open)}
                        type="button"
                        variant="ghost"
                        color="text"
                        size="smaller"
                        onClick={on_toggle_debug}
                        className={twMerge(
                            "shrink-0 p-1! text-ink-secondary dark:text-ink-secondary hover:text-ink hover:dark:text-ink hover:bg-sunken hover:dark:bg-sunken rounded-default transition-colors duration-[var(--m-fast)] focus-visible:ring-2 focus-visible:ring-ink",
                            debug_open && "bg-sunken text-ink dark:text-ink",
                        )}
                    >
                        <Bug size={14} aria-hidden />
                    </Button>
                ) : null}
                <StopBotButton bot_name={bot.name} disabled={!stoppable} />
            </Row>
            {debug_open && on_toggle_debug ? (
                <Suspense fallback={null}>
                    <TracePanel key={trace_session_id} session_id={trace_session_id} open={Boolean(debug_open)} />
                </Suspense>
            ) : null}
        </Stack>
    );
}
