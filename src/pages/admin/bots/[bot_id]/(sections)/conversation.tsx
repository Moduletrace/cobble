import isCrewMessage from "@/src/utils/is-crew-message";
import { lazy, Suspense, useContext, useEffect, useMemo, useRef, useState } from "react";
import awaitsReply from "../(utils)/awaits-reply";
import planMarksReplyDue from "../(utils)/plan-marks-reply-due";
import Stack from "@moduletrace/twui/layout/Stack";
import type { BotMessageReactionEmoji } from "@/src/dict/bot-dict";
import type {
    BotJobUpdateData,
    BotMemoryUpdatedData,
    BotMessageReactionData,
    BotMessageWithAttachments,
    BotPlanView,
} from "@/src/types";
import { AppContext } from "@/src/pages/__root";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import useLiveBots from "@/src/hooks/use-live-bots";
import useServerEvent from "@/src/hooks/use-server-event";
import useLiveWorkspaces from "@/src/layouts/bots/(hooks)/use-live-workspaces";
import { BotComputersContext } from "../(data)/bot-computers-context";
import { CrewBotsContext } from "../(data)/crew-bots-context";
import { CrewWorkspacesContext } from "../(data)/crew-workspaces-context";
import { BotMessageActionsContext } from "../(data)/message-actions-context";
import { SpeakMessageContext } from "../(data)/speak-message-context";
import {
    StopBotContext,
    type StopBotState,
} from "../(data)/stop-bot-context";
import reactToBotMessage from "../(functions)/react-to-bot-message";
import turnOffPlanMode from "../(functions)/turn-off-plan-mode";
import botBusyState from "../(utils)/bot-busy-state";
import dropSentMessage from "../(utils)/drop-sent-message";
import useBotComputers from "../(hooks)/use-bot-computers";
import useStopBot from "../(hooks)/use-stop-bot";
import useTaskProgress from "../(hooks)/use-task-progress";
import useReplyProgress from "../(hooks)/use-reply-progress";
import useReplyCatchUp from "../(hooks)/use-reply-catch-up";
import useOpenReplyJobs from "../(hooks)/use-open-reply-jobs";
import useSessionPlan from "../(hooks)/use-session-plan";
import usePlanMode from "../(hooks)/use-plan-mode";
import useWarmCli from "../(hooks)/use-warm-cli";
import useSpeakMessage from "../(hooks)/use-speak-message";
import useOlderMessages from "../(hooks)/use-older-messages";
import ConversationHeader from "../(partials)/conversation-header";
import useDebugOpen from "../(hooks)/use-debug-open";
import MessageThread from "../(partials)/message-thread";
import useBotActiveChats from "../(hooks)/use-bot-active-chats";
import useSessionDelegations from "../(hooks)/use-session-delegations";
import TaskThreadCard from "../(partials)/task-thread-card";
import conversationHref from "@/src/utils/conversation-href";
import Composer, { type ComposerHandle } from "../(partials)/composer";
/**
 * A computer's live screen (noVNC, its websocket and transport) is only
 * needed once the user opens one, so it loads as its own chunk.
 */
const ComputerViewerModal = lazy(
    () => import("../(partials)/computer-viewer-modal"),
);
import HistoryErrorRow from "../(partials)/history-error-row";
import useConversationHistory from "../(hooks)/use-conversation-history";
import mergeLoadedHistory from "../(utils)/merge-loaded-history";
import LoadingLine from "@/src/components/general/loading-line";
import SessionMovedBar from "../(partials)/session-moved-bar";
import AskSessionBar from "../(partials)/ask-session-bar";
import useBotProcesses from "../(hooks)/use-bot-processes";
import SessionProcessesBar from "../(partials)/session-processes-bar";
import SessionPlanBar from "../(partials)/session-plan-bar";
import SessionRoutineBar from "../(partials)/session-routine-bar";
import SessionHookBar from "../(partials)/session-hook-bar";
import SessionTaskBar from "../(partials)/session-task-bar";
import NoModelNotice from "../(partials)/no-model-notice";
import syncSessionQuery from "../(utils)/sync-session-query";
import announceShownSession from "@/src/functions/frontend/announce-shown-session";
import requestLiveCrewRefresh from "@/src/functions/frontend/request-live-crew-refresh";

/**
 * The conversation column: header, bottom-anchored thread, composer, the
 * thread and composer held to a readable width. Shows one session of the
 * bot's conversation, on its own or in a workspace (`pageProps.workspace`).
 * The bot's computers are shared with the header's modal and the computer
 * buttons in the thread, so a switch from either shows in both; either
 * can open one in the viewer. Bot messages can be read aloud, one at a
 * time. Text selected in the thread can be quoted in the composer, which
 * mentions the crew and workspaces the user sees. The page brings
 * everything but the history, so the header and composer show at once;
 * the history (the session's latest messages and the bot's task there)
 * loads on the client with a loading line under the header, and again
 * when the back button restores the page. Older messages load as the
 * thread scrolls up. `?session_id=` opens another session of the
 * conversation; a closed one shows, in the composer's place, a link to
 * where the conversation went on. Up recalls the last message the user
 * sent, in the composer.
 */
export default function Conversation() {
    const { pageProps } = useContext(AppContext);
    const bot = pageProps?.bot;
    const workspace = pageProps?.workspace?.id ? pageProps.workspace : null;
    const workspace_id = workspace?.id || null;

    const [messages, setMessages] = useState<BotMessageWithAttachments[]>(
        [],
    );
    /**
     * The step the reply running when the history loaded is on, read with
     * it so a refreshed thread shows the run's line straight away instead
     * of only the thinking row's label until its next push.
     */
    const [reply_step, setReplyStep] = useState<BotJobUpdateData | null>(null);
    /**
     * Messages sent here that the server hasn't confirmed yet, shown after
     * the saved ones so a slow connection never hides what was typed. They
     * give way to the saved message, which arrives by the response or a
     * push.
     */
    const [pending_messages, setPendingMessages] = useState<
        BotMessageWithAttachments[]
    >([]);
    const [session_id, setSessionId] = useState<number | null>(null);
    /**
     * Set when the session shown was carried over into a newer one
     * (opened by `?session_id=`, or carried on from while on screen): that
     * session, which the composer gives way to a link to.
     */
    const [moved_to_session_id, setMovedToSessionId] = useState<number | null>(null);
    /**
     * The page was opened on one session (`?session_id=`) rather than the
     * live conversation: that's the way back into an old thread, so it
     * stays there even when that session was carried on into a newer one.
     */
    const pinned_session = useRef(
        typeof window != "undefined" && new URLSearchParams(window.location.search).has("session_id"),
    ).current;
    /**
     * How many replies the session still has to come, as the last catch-up
     * read found them, or null while that isn't known yet. A reply that ends
     * without a message leaves the last word the user's, so without this the
     * thread would wait on an answer that is never coming.
     */
    const [open_reply_jobs, setOpenReplyJobs] = useState<number | null>(null);
    /**
     * The plan open in this session, as the history read and its pushes
     * leave it: the bar above the thread keeps it one click away however
     * far the conversation has moved on.
     */
    const [session_plan, setSessionPlan] = useState<BotPlanView | null>(null);
    /**
     * The bot's message the user asked to run again, while its answer is on
     * its way. The new reply lands as another message, so this stands the
     * thinking row up until one does, whether or not the thread looks
     * unanswered. Only a newer bot message clears it: a run queued a moment
     * ago has no job yet, so a read of the open jobs would put the message
     * back while the bot is still thinking.
     */
    const [rerun_after_id, setRerunAfterId] = useState<number | null>(null);
    const [has_other_unread, setHasOtherUnread] = useState(false);
    /**
     * The debug logs under the thinking row, which its bug button toggles.
     * Remembered per user, so it stays as they left it in every
     * conversation (`useDebugOpen`).
     */
    const { open: debug_open, setOpen: set_debug_open } = useDebugOpen({
        user_id: pageProps?.user?.id,
    });
    /**
     * The text model the bot runs on here; none shows a notice in the
     * thread. A save in the models modal updates it.
     */
    const [text_model, setTextModel] = useState(pageProps?.bot_text_model || null);
    useWarmCli({ bot_id: bot?.id || undefined, workspace_id, model: moved_to_session_id ? null : text_model });
    const [reply_to, setReplyTo] = useState<BotMessageWithAttachments | null>(
        null,
    );
    /**
     * Plan mode: the next message asks the bot to plan and read, and
     * change nothing. It belongs to this conversation, stays where the user
     * left it on this device, and Tab anywhere on the page turns it on and
     * off.
     */
    const { plan_mode, set_plan_mode, toggle_plan_mode } = usePlanMode({
        bot_id: bot?.id,
        workspace_id,
    });

    /**
     * Tab anywhere on the page turns Plan mode on and off. Bubble phase and
     * `defaultPrevented`, so the composer's mention menu (`Tab` picks an
     * item) and an open modal keep their own keys, and modifiers keep the
     * browser's.
     */
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key != "Tab" || event.defaultPrevented) return;
            if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
            if (document.querySelector('[role="listbox"], [role="dialog"]')) return;

            event.preventDefault();
            toggle_plan_mode();
        };

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    }, [toggle_plan_mode]);

    /**
     * A quote picked in one session doesn't follow the thread to another,
     * and neither does a message still on its way to the old one. The
     * first session the thread learns of isn't a move: what was sent
     * before the history landed stays.
     */
    const known_session = useRef<number | null>(null);
    /**
     * Set when the user's own message carried the conversation into a new
     * session (the rollover at the session length): the thread follows
     * it, and what's on its way goes there, so it stays.
     */
    const following_send = useRef(false);

    useEffect(() => {
        const moved = Boolean(known_session.current);

        known_session.current = session_id;

        if (!moved) return;

        if (following_send.current) {
            following_send.current = false;
            setReplyTo(null);
            return;
        }

        setReplyTo(null);
        setPendingMessages([]);
    }, [session_id]);

    const bots = useLiveBots({
        bots: pageProps?.bots || [],
        open_bot_id: bot?.id || undefined,
        workspace_id,
    });
    const live_bot = bots.find((b) => b.id == bot?.id) || bot;
    const workspaces = useLiveWorkspaces({
        workspaces: pageProps?.workspaces || [],
        open_workspace_id: workspace_id || undefined,
    });
    const composer = useRef<ComposerHandle>(null);
    const bot_computers = useBotComputers({
        bot_id: bot?.id || 0,
        workspace_id,
        computers: pageProps?.bot_computers || [],
    });
    const stop_bot = useStopBot({
        bot_id: bot?.id || 0,
        workspace_id,
    });

    const speak = useSpeakMessage({
        enabled: Boolean(pageProps?.bot_voice?.speech),
    });

    const progress = useTaskProgress({
        bot_id: bot?.id || 0,
        session_id,
        task: null,
    });

    const active_chats = useBotActiveChats({
        bot_id: Number(bot?.id) || 0,
        session_id,
    });

    const background = useBotProcesses({ bot_id: Number(bot?.id) || 0 });

    const delegations = useSessionDelegations({
        bot_id: Number(bot?.id) || 0,
        session_id,
    });

    const older = useOlderMessages({
        session_id,
        has_more: false,
        first_message_id: Number(messages[0]?.id) || null,
        onLoaded: ({ messages: older_messages }) =>
            setMessages((prev) => [
                ...older_messages.filter(
                    (message) => !prev.some((m) => m.id == message.id),
                ),
                ...prev,
            ]),
    });

    /**
     * The task the session on show is the chat about, if it's a task's
     * thread: it opens with that task's card.
     */
    const [session_task_id, setSessionTaskId] = useState<number | null>(null);

    /**
     * The routine or hook the session on show is the thread of: each pins
     * a row above the thread, with the plan below it.
     */
    const [session_routine_id, setSessionRoutineId] = useState<number | null>(null);
    const [session_hook_id, setSessionHookId] = useState<number | null>(null);

    const history = useConversationHistory({
        bot_id: Number(bot?.id) || 0,
        workspace_id,
        onLoaded: ({ history }) => {
            const loaded_session_id = Number(history.session.id);

            setSessionId(loaded_session_id);
            setMovedToSessionId(history.moved_to_session_id || null);
            syncSessionQuery({ session: history.session });
            announceShownSession({
                bot_id: Number(bot?.id) || 0,
                workspace_id,
                session: history.session,
            });
            setMessages((prev) => mergeLoadedHistory({ shown: prev, history }));
            setSessionTaskId(Number(history.session.task_id) || null);
            setSessionRoutineId(Number(history.session.routine_id) || null);
            setSessionHookId(Number(history.session.hook_id) || null);
            older.reset({
                session_id: loaded_session_id,
                has_more: history.has_more,
                previous_session_id: Number(history.session.previous_session_id) || null,
            });
            progress.reset({ task: history.task });
            setReplyStep(history.step || null);
            setOpenReplyJobs(history.open_jobs ?? null);
            setSessionPlan(history.plan ?? null);
            active_chats.reset({ chats: history.active_chats });
            delegations.reset({ delegations: history.delegations });
            setRerunAfterId(null);
        },
    });

    const thread_messages = useMemo(
        () => [...messages, ...pending_messages],
        [messages, pending_messages],
    );

    const last_saved_id = messages[messages.length - 1]?.id || null;
    const last_thread_message = thread_messages[thread_messages.length - 1];
    /**
     * A session moved on from gets no reply here: the bot answered in the
     * new one. The face is the live one, as the thinking row reads it: the
     * page's is from when it rendered, so after an interim message the
     * catch-up would stop while the row stays up. See `awaitsReply` for the
     * open replies: a message a stopped run left unanswered is not waited on.
     */
    const awaiting_reply = awaitsReply({
        moved_on: Boolean(moved_to_session_id),
        rerun_message_id: rerun_after_id,
        last_message: last_thread_message,
        face: live_bot?.face,
        open_reply_jobs,
    });

    const reply_progress = useReplyProgress({
        bot_id: bot?.id || 0,
        session_id,
        last_message_id: last_saved_id,
        seed: reply_step,
    });

    useReplyCatchUp({
        session_id,
        awaiting_reply,
        /**
         * A queued or running task of this session keeps the poll going after
         * the reply that queued it landed: nothing else reads it again, so a
         * run waiting behind another on its computer would never show.
         */
        running: Boolean(progress.task_id) || Boolean(open_reply_jobs),
        last_message_id: last_saved_id,
        on_open_jobs: ({ open_jobs }) => setOpenReplyJobs(open_jobs),
        /**
         * A carry whose push the page missed: the live conversation goes to
         * the session that answers, rather than waiting on this one for
         * ever. A pinned read stays where it is, as the push path does.
         */
        on_moved_to: () => {
            if (!pinned_session) history.retry();
        },
    });

    /**
     * A plan step is queued by the app with no user message before it, so
     * the bot's own report has the last word while the next step runs: a
     * step pushed for this session stands the thinking row over it.
     */
    useOpenReplyJobs({
        bot_id: Number(bot?.id) || 0,
        session_id,
        on_open_jobs: () => setOpenReplyJobs(1),
    });

    /**
     * An active plan has a step reply on its way, queued by the app with no
     * user message before it: mark it due here so the thinking row stands at
     * once instead of waiting for the run's first step push.
     */
    useSessionPlan({
        session_id,
        on_change: (plan) => {
            setSessionPlan(plan);

            if (planMarksReplyDue({ plan })) setOpenReplyJobs(1);
        },
    });

    /**
     * The thread's pull-to-reload: the page's crew read again (the layout
     * answers the request) and this conversation's history, which skips
     * the loading line since the pull shows its own spinner.
     */
    const reload_conversation = async () => {
        requestLiveCrewRefresh();
        await history.reload();
    };

    /**
     * A message that starts a newer session (sent here or in another tab)
     * moves the thread onto it.
     */
    const startsNewSession = (message: BotMessageWithAttachments) =>
        Boolean(
            message.session_id &&
            (!session_id || Number(message.session_id) > session_id),
        );

    useServerEvent({
        event: "server:bot-message",
        onData: (message: BotMessageWithAttachments) => {
            if (message.bot_id != bot?.id) return;
            if ((message.workspace_id || null) != workspace_id) return;

            /**
             * A pushed copy of a message sent here (its response can come
             * after the push) takes the pending bubble's place.
             */
            setPendingMessages((prev) =>
                dropSentMessage({ pending: prev, message }),
            );

            /**
             * A message the user sent, here or in another tab, has a reply
             * queued behind it: what the last read said about open replies is
             * out of date.
             */
            if (message.author == "user") setOpenReplyJobs(null);

            /**
             * Before the history lands the thread has no session yet: the
             * message waits in the thread, and the history merges with it.
             */
            if (
                session_id &&
                message.session_id &&
                message.session_id != session_id
            ) {
                /**
                 * This session's conversation was carried into a new one,
                 * whose summary opens it. The live page follows it without
                 * a word (the bot's answer lands there, and a rollover's
                 * message on its way goes there too); a page opened on this
                 * session keeps its thread and offers the way on instead.
                 */
                if (Number(message.carried_from_session_id) == session_id) {
                    if (pending_messages.length || !pinned_session) {
                        following_send.current = Boolean(pending_messages.length);
                        history.retry();
                        return;
                    }

                    setMovedToSessionId(Number(message.session_id));
                    return;
                }

                /**
                 * The user wrote in a newer session (another tab, or a
                 * rollover whose summary push was missed): the thread
                 * moves there, and loads it so its opening shows too.
                 */
                if (message.author == "user" && !isCrewMessage({ message }) && startsNewSession(message)) {
                    setSessionId(Number(message.session_id));
                    setMessages([message]);
                    history.retry();
                } else if (message.author == "user" && !isCrewMessage({ message })) {
                    window.location.reload();
                } else {
                    setHasOtherUnread(true);
                }

                return;
            }

            /**
             * A copy already shown keeps its place; one that arrives with
             * its usage (the relay or the catch-up, after a push without
             * it) fills in the tokens, and a changed `needs_you` (a retried
             * failure notice) is taken from the push.
             */
            /**
             * The answer the user asked to run again is the bot's next word:
             * anything else landing (an interim note, a crew request's
             * outcome) ends the wait too.
             */
            setRerunAfterId((current) =>
                current && Number(message.id) != current ? null : current,
            );

            setMessages((prev) =>
                prev.some((m) => m.id == message.id)
                    ? prev.map((m) =>
                          m.id == message.id &&
                          ((message.usage && !m.usage) ||
                              message.needs_you != m.needs_you)
                              ? {
                                    ...m,
                                    usage: m.usage || message.usage,
                                    needs_you: message.needs_you,
                                }
                              : m,
                      )
                    : [...prev, message],
            );

            if (message.author == "bot" && message.session_id) {
                fetchApi(`/api/admin/bots/mark-read`, {
                    method: "POST",
                    body: { session_id: message.session_id },
                }).catch(() => {});
            }
        },
    });

    /**
     * A reaction toggled here or in another tab, or something from this
     * conversation saved to the bot's memory (its chip): the pushed fields
     * replace the message's own.
     */
    const patchMessage = ({
        message_id,
        ...fields
    }: BotMessageReactionData | BotMemoryUpdatedData) => {
        setMessages((prev) =>
            prev.map((message) =>
                Number(message.id) == message_id
                    ? { ...message, ...fields }
                    : message,
            ),
        );
    };

    useServerEvent({ event: "server:bot-reaction", onData: patchMessage });
    useServerEvent({ event: "server:bot-memory-updated", onData: patchMessage });

    const reactToMessage = async ({
        message_id,
        emoji,
    }: {
        message_id: number;
        emoji: BotMessageReactionEmoji;
    }) => {
        const res = await reactToBotMessage({ message_id, emoji });

        if (res.success && res.singleRes) patchMessage(res.singleRes);
    };

    /**
     * Kept the same across renders, so a live step or a face change
     * doesn't re-render every message (they read it from context). It
     * changes only when Plan mode does, which is what those messages'
     * button reads.
     */
    const message_actions = useMemo(
        () => ({
            onReply: ({ message }: { message: BotMessageWithAttachments }) =>
                setReplyTo(message),
            onReact: reactToMessage,
            onRetry: ({ message }: { message: BotMessageWithAttachments }) => {
                /**
                 * The bot is on it again: the notice no longer needs the
                 * user, the read of open replies from before the retry is
                 * stale, and the thinking row stands until the answer lands
                 * (a reply run again doesn't look unanswered).
                 */
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id == message.id ? { ...m, needs_you: 0 } : m,
                    ),
                );
                setOpenReplyJobs(null);
                setRerunAfterId(Number(message.id));
            },
            onUseSuggestion: ({ text }: { text: string }) =>
                composer.current?.insertText({ text }),
            plan_mode,
            onTurnOffPlanMode: () =>
                turnOffPlanMode({
                    set_plan_mode,
                    insert_text: (params) => composer.current?.insertText(params),
                }),
        }),
        [plan_mode, set_plan_mode],
    );

    if (!bot?.id || !live_bot) return null;

    /**
     * What the stop control pulls the plug on, read the way the thinking
     * row reads it: the same conditions, so the header's row is enabled
     * exactly while the thread shows the bot at work.
     */
    const status = botBusyState({
        bot: live_bot,
        active_chats: active_chats.chats,
        answering_ask: Boolean(pageProps?.answer_ask) && live_bot.face == "working",
        awaiting_reply,
        receiving: pending_messages.length > 0,
        has_task: Boolean(progress.task_id),
    });
    const stop_state: StopBotState = { ...stop_bot, can_stop: status.stoppable };

    /**
     * The thread, kept intact so the stop control can wrap it without
     * reindenting every provider.
     */
    const previous_session_href = older.previous_session_id
        ? conversationHref({
              bot_id: Number(bot?.id) || 0,
              workspace_id,
              session_id: older.previous_session_id,
          })
        : null;

    const thread = (
        <CrewBotsContext.Provider value={bots}>
            <CrewWorkspacesContext.Provider value={workspaces}>
                <BotComputersContext.Provider value={bot_computers}>
                    <SpeakMessageContext.Provider value={speak}>
                        <BotMessageActionsContext.Provider
                            value={message_actions}
                        >
                            <Stack className="grow min-w-0 h-full gap-0! items-stretch">
                                <ConversationHeader
                                    bot={live_bot}
                                    workspace={workspace}
                                    has_other_unread={has_other_unread}
                                    model={text_model}
                                    onModelChange={setTextModel}
                                    plan_mode={plan_mode}
                                />
                                {session_routine_id ? (
                                    <SessionRoutineBar
                                        key={session_routine_id}
                                        cron_job_id={session_routine_id}
                                        session_id={session_id || undefined}
                                    />
                                ) : null}
                                {session_hook_id ? (
                                    <SessionHookBar key={session_hook_id} hook_id={session_hook_id} />
                                ) : null}
                                {session_task_id ? (
                                    <SessionTaskBar key={session_task_id} task_id={session_task_id} />
                                ) : null}
                                <SessionPlanBar plan={session_plan} />
                                <SessionProcessesBar processes={background.processes} onChanged={background.reload} />
                                {moved_to_session_id ? null : (
                                    <AskSessionBar
                                        bot_id={Number(bot.id)}
                                        workspace_id={workspace_id}
                                        session_id={session_id}
                                    />
                                )}
                                {history.loading ? (
                                    <LoadingLine label="Loading the conversation" />
                                ) : null}
                                {history.error ? (
                                    <HistoryErrorRow
                                        error={history.error}
                                        onRetry={history.retry}
                                    />
                                ) : null}
                                <MessageThread
                                    bot={live_bot}
                                    answer_ask={pageProps?.answer_ask ?? null}
                                    messages={thread_messages}
                                    progress={progress.text}
                                    reply_progress={reply_progress}
                                    receiving={pending_messages.length > 0}
                                    awaiting_reply={awaiting_reply}
                                    moved_on={Boolean(moved_to_session_id)}
                                    has_task={Boolean(progress.task_id)}
                                    rerun_message_id={rerun_after_id}
                                    session_id={session_id}
                                    debug_open={debug_open}
                                    on_toggle_debug={() =>
                                        set_debug_open(!debug_open)
                                    }
                                    notice={
                                        !text_model && !history.loading ? (
                                            <NoModelNotice bot_name={live_bot.name || "This bot"} />
                                        ) : null
                                    }
                                    opening={
                                        session_task_id ? (
                                            <TaskThreadCard key={session_task_id} task_id={session_task_id} />
                                        ) : null
                                    }
                                    status={status}
                                    active_chats={active_chats.chats}
                                    delegations={delegations.delegations}
                                    older={{ ...older, previous_session_href }}
                                    onReload={reload_conversation}
                                    onQuote={({ text }) =>
                                        composer.current?.insertQuote({ text })
                                    }
                                />
                                {moved_to_session_id ? (
                                    <SessionMovedBar
                                        bot_id={Number(bot.id)}
                                        workspace_id={workspace_id}
                                        moved_to_session_id={moved_to_session_id}
                                    />
                                ) : (
                                    <Composer
                                        handle_ref={composer}
                                        bot={bot}
                                        workspace_id={workspace_id}
                                        extensions={pageProps?.bot_extensions}
                                        voice={pageProps?.bot_voice}
                                        has_browsers={Boolean(pageProps?.has_browsers)}
                                        max_chars={pageProps?.message_max_chars}
                                        max_attachment_bytes={pageProps?.attachment_max_bytes}
                                        session_id={session_id}
                                        previous_messages={thread_messages}
                                        reply_to={reply_to}
                                        onCancelReply={() => setReplyTo(null)}
                                        plan_mode={plan_mode}
                                        onTogglePlanMode={toggle_plan_mode}
                                        onSendStart={({ message }) => {
                                            /**
                                             * A reply is queued for it, so
                                             * the thread waits on one again
                                             * (a session that had none left
                                             * stopped polling).
                                             */
                                            setOpenReplyJobs(null);
                                            setPendingMessages((prev) => [
                                                ...prev,
                                                message,
                                            ]);
                                        }}
                                        onSendFailed={({ temp_id }) =>
                                            setPendingMessages((prev) =>
                                                prev.filter(
                                                    (message) =>
                                                        message.id != temp_id,
                                                ),
                                            )
                                        }
                                        onSent={({ message }) => {
                                            setReplyTo(null);
                                            setPendingMessages((prev) =>
                                                dropSentMessage({
                                                    pending: prev,
                                                    message,
                                                }),
                                            );

                                            if (
                                                startsNewSession(message) &&
                                                message.session_id != session_id
                                            ) {
                                                following_send.current = true;
                                                setSessionId(
                                                    Number(message.session_id),
                                                );
                                                setMessages([message]);
                                                history.retry();
                                                return;
                                            }

                                            setMessages((prev) =>
                                                prev.some((m) => m.id == message.id)
                                                    ? prev
                                                    : [...prev, message],
                                            );
                                        }}
                                    />
                                )}
                            </Stack>
                        </BotMessageActionsContext.Provider>
                        <Suspense fallback={null}>
                            <ComputerViewerModal bot={live_bot} />
                        </Suspense>
                    </SpeakMessageContext.Provider>
                </BotComputersContext.Provider>
            </CrewWorkspacesContext.Provider>
        </CrewBotsContext.Provider>
    );

    return (
        <StopBotContext.Provider value={stop_state}>{thread}</StopBotContext.Provider>
    );
}
