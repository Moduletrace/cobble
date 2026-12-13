import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import { useCallback, useEffect, useRef, useState } from "react";
import useRefocus from "@/src/hooks/use-refocus";
import useServerEvent from "@/src/hooks/use-server-event";
import type { BotActiveChat, BotJobUpdateData, BotUpdatedData } from "@/src/types";

type Params = {
    bot_id: number;
    /**
     * The session on screen, which never lists itself.
     */
    session_id?: number | null;
};

/**
 * Pushes come in bursts (a job queued, its face, its first step): one read
 * for the lot.
 */
const RefreshDelayMs = 500;

/**
 * The user's other conversations with the bot that have a run open, shown
 * at the end of the thread. Seeded by the history read (`reset`), read
 * again (`api/admin/bots/active-chats`) whenever the bot's face or tasks
 * are pushed, a step lands from a session the list doesn't hold (a run
 * started elsewhere) and on every return to the page; a step from a
 * listed session only moves its card's line.
 */
export default function useBotActiveChats({ bot_id, session_id }: Params) {
    const [chats, setChats] = useState<BotActiveChat[]>([]);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const open_session = useRef(session_id);
    const listed = useRef(chats);

    open_session.current = session_id;
    listed.current = chats;

    const load = useCallback(async () => {
        const asked = open_session.current;

        if (!asked) return;

        const res = await fetchApi<Record<string, unknown>, APIResponseObject<BotActiveChat>>(
            `/api/admin/bots/active-chats`,
            { method: "POST", body: { session_id: asked } },
        ).catch(() => null);

        if (open_session.current != asked) return;
        if (!res?.success || !Array.isArray(res.payload)) return;

        setChats(res.payload);
    }, []);

    const refresh = useCallback(() => {
        if (timer.current) clearTimeout(timer.current);

        timer.current = setTimeout(() => {
            timer.current = null;
            void load();
        }, RefreshDelayMs);
    }, [load]);

    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
    }, []);

    useServerEvent({
        event: "server:bot-updated",
        onData: (data: BotUpdatedData) => {
            if (data.id == bot_id) refresh();
        },
    });

    useServerEvent({
        event: "server:bot-job-update",
        onData: (update: BotJobUpdateData) => {
            if (update.bot_id != bot_id || !update.session_id) return;
            if (update.session_id == open_session.current) return;

            const card = listed.current.find((chat) => chat.session_id == update.session_id);

            if (!card) return refresh();
            if (!update.text) return;

            setChats((prev) =>
                prev.map((chat) =>
                    chat.session_id == update.session_id ? { ...chat, step: update.text || null } : chat,
                ),
            );
        },
    });

    useRefocus({ onRefocus: refresh });

    const reset = useCallback(({ chats }: { chats?: BotActiveChat[] | null }) => {
        setChats(chats || []);
    }, []);

    /**
     * The thread may move to one of the listed sessions (a carry-over)
     * before the next read: it never lists itself.
     */
    return { chats: chats.filter((chat) => chat.session_id != session_id), reset };
}
