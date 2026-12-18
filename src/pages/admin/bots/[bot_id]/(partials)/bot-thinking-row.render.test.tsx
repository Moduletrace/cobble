import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type { BotActiveChat, BotWithLastMessage } from "@/src/types";
import { StopBotContext } from "../(data)/stop-bot-context";
import botBusyState from "../(utils)/bot-busy-state";
import MessageThread from "./message-thread";
import BotThinkingRow from "./bot-thinking-row";

function bot(overrides: Partial<BotWithLastMessage>): BotWithLastMessage {
    return {
        id: 1,
        name: "Ember",
        color: "#c2410c",
        stone: "ember",
        face: "working",
        ...overrides,
    } as BotWithLastMessage;
}

/**
 * The row under the thread: its label, and the step of the work it shows.
 * The reply's step is the one a reload has to bring back, or the row sits
 * on its label until the run's next push.
 */
describe("BotThinkingRow", () => {
    test("a fresh session keeps the running session's status and controls", () => {
        const ember = bot({ status_line: "Thinking" });
        const previous: BotActiveChat = {
            session_id: 7,
            workspace_id: null,
            workspace_name: null,
            workspace_image_media_id: null,
            title: "Invoice review",
            thread_kind: null,
            job_id: 21,
            job_kind: "reply",
            job_title: "Thinking",
            job_status: "processing",
            step: "Reading the report",
            href: "/admin/bots/1?session_id=7",
        };
        const active_chats = [previous];
        const state = botBusyState({ bot: ember, active_chats });
        const html = renderToString(
            <StopBotContext.Provider value={{ can_stop: state.stoppable, stopping: false, stop: async () => {} }}>
                <MessageThread
                    bot={ember}
                    messages={[]}
                    session_id={9}
                    status={state}
                    active_chats={active_chats}
                    on_toggle_debug={() => {}}
                    onReload={async () => {}}
                />
            </StopBotContext.Provider>,
        );

        expect(html).toContain("Ember is working in another session");
        expect(html).toContain("Stop Ember");
        expect(html).toContain("Show the debug logs");
        expect(html).toContain('href="/admin/bots/1?session_id=7"');
        expect(html).toContain("Invoice review · Reading the report");
        expect(html).not.toContain("also working in");
        expect(state.other_session_id).toBe(7);
        expect(state.thinking).toBe(false);
    });

    test("a reply owed here shows the step it's on", () => {
        const ember = bot({});
        const status = botBusyState({ bot: ember, awaiting_reply: true });
        const html = renderToString(
            <BotThinkingRow
                bot={ember}
                status={status}
                reply_progress="Reading the invoice"
            />,
        );

        expect(html).toContain("Ember is thinking");
        expect(html).toContain("Reading the invoice");
    });

    test("a task shows the step it's on", () => {
        const ember = bot({ status_line: "Working on a task" });
        const html = renderToString(
            <BotThinkingRow
                bot={ember}
                status={botBusyState({ bot: ember, has_task: true })}
                progress="Using sandbox_execute_bash"
            />,
        );

        expect(html).toContain("Ember is working");
        expect(html).toContain("Using sandbox_execute_bash");
    });

    test("no step yet shows the label alone", () => {
        const ember = bot({});
        const html = renderToString(
            <BotThinkingRow bot={ember} status={botBusyState({ bot: ember, awaiting_reply: true })} />,
        );

        expect(html).toContain("Ember is thinking");
        expect(html).not.toContain("Reading the invoice");
    });
});
