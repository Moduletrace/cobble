import { lazy, memo, Suspense, useContext } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Row from "@moduletrace/twui/layout/Row";
import Stack from "@moduletrace/twui/layout/Stack";
import type { BotMessageWithAttachments } from "@/src/types";
import linkComputerRefs from "@/src/utils/link-computer-refs";
import { BotMessageActionsContext } from "../(data)/message-actions-context";
import { MessageIdContext } from "../(data)/message-answer-context";
import { MessageMarkdownComponents } from "../(data)/message-markdown-components";
import { QuotableAttribute } from "../(hooks)/use-message-selection";
import CarriedOverChip from "./carried-over-chip";
import GroupTimestamp from "./group-timestamp";
import MessageActions from "./message-actions";
import MessageReactions from "./message-reactions";
import MessageReplyQuote from "./message-reply-quote";
import MessageImages from "./message-images";
import MessageNoToolsChip from "./message-no-tools-chip";
import MessagePlanChip from "./message-plan-chip";
import MessageTaskChips from "./message-task-chips";
import MessageUsageChip from "./message-usage-chip";
import NeedsYouChip from "./needs-you-chip";
import PlanModeOffButton from "./plan-mode-off-button";
import SpeakMessageButton from "./speak-message-button";

/**
 * Loaded with the first message that has one: few do, and the
 * conversation page's first load is held to a budget.
 */
const MessageMemoryChip = lazy(() => import("./message-memory-chip"));

/**
 * Kept module-level: a new array on every render makes `react-markdown`
 * parse the message again.
 */
const RemarkPlugins = [remarkGfm];

type Props = {
    message: BotMessageWithAttachments;
    bot_name: string;
    /**
     * The group's time, on the last message only: shown beside its play
     * button.
     */
    at?: number;
    /**
     * This is the bot's last word in the conversation, so it can be run
     * again.
     */
    rerun?: boolean;
};

/**
 * One bot message, rendered from markdown (GFM; raw HTML is never
 * rendered). The summary opening a session the bot moved into is
 * headed by a link to the session it carries on from. Computers it names (`computerRef`) show as buttons that
 * switch the bot to them. A quoted reply sits above it, the images it's
 * about (attached or named as files) under its text, the tracker tasks
 * it's about and its reactions below, and a row under it replies, reacts, reads it aloud and shows
 * why it needs you, and a reply that ran in Plan mode carries the button
 * that leaves the mode. Its text can be selected and quoted.
 *
 * Memoized: a message only renders (and parses its markdown) again when
 * it changes, not on every live step of the thread.
 */
function BotMessageLine({ message, bot_name, at, rerun }: Props) {
    const { onReact } = useContext(BotMessageActionsContext);
    const can_speak = Boolean(message.id && message.text?.trim());

    return (
        <Stack className="w-full min-w-0 gap-1.5! items-start max-w-full">
            {message.carried_from_session_id && message.bot_id ? (
                <CarriedOverChip
                    bot_id={message.bot_id}
                    workspace_id={message.workspace_id}
                    session_id={message.carried_from_session_id}
                />
            ) : null}
            {message.reply_to ? (
                <MessageReplyQuote
                    reply_to={message.reply_to}
                    bot_name={bot_name}
                />
            ) : null}
            <Stack
                {...{ [QuotableAttribute]: "" }}
                className="w-full gap-2.5! items-start wrap-anywhere [&>*]:max-w-full"
            >
                <MessageIdContext.Provider value={Number(message.id) || null}>
                    <Markdown
                        remarkPlugins={RemarkPlugins}
                        components={MessageMarkdownComponents}
                    >
                        {linkComputerRefs({ text: message.text || "" })}
                    </Markdown>
                </MessageIdContext.Provider>
            </Stack>
            <MessageImages message={message} />
            {message.plan_mode ? (
                <Row className="gap-2! items-center">
                    <PlanModeOffButton />
                </Row>
            ) : null}
            <MessageTaskChips tasks={message.tasks} />
            {message.plan_id ? <MessagePlanChip plan_id={Number(message.plan_id)} /> : null}
            {message.memory_update_id ? (
                <Suspense>
                    <MessageMemoryChip memory_update_id={Number(message.memory_update_id)} />
                </Suspense>
            ) : null}
            {message.id ? (
                <MessageReactions
                    message_id={message.id}
                    reactions={message.reactions}
                    onReact={onReact}
                />
            ) : null}
            <Row className="gap-3! items-center">
                {message.needs_you ? <NeedsYouChip /> : null}
                {at ? <GroupTimestamp at={at} /> : null}
                <MessageUsageChip usage={message.usage} />
                <MessageNoToolsChip message={message} />
                {can_speak ? (
                    <SpeakMessageButton message_id={Number(message.id)} />
                ) : null}
                <MessageActions message={message} rerun={rerun} />
            </Row>
        </Stack>
    );
}

export default memo(BotMessageLine);
