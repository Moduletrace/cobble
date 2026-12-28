import { useCallback, useEffect, useRef, useState } from "react";
import useRefocus from "@/src/hooks/use-refocus";
import useServerEvent from "@/src/hooks/use-server-event";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { BotProcessChangedData, BotProcessView } from "@/src/types";

/**
 * A push that never landed (a phone asleep, a socket gone) must not leave a
 * finished process on the bar: the list is read again this often while one
 * runs.
 */
const PollMs = 30 * 1000;

/**
 * The user's background processes with the bot, wherever it started them:
 * read on load, when one starts or ends, on every return to the page and
 * now and then while one runs.
 */
export default function useBotProcesses({ bot_id }: { bot_id: number }) {
    const [processes, setProcesses] = useState<BotProcessView[]>([]);
    const open_bot = useRef(bot_id);

    open_bot.current = bot_id;

    const load = useCallback(async () => {
        const asked = open_bot.current;

        if (!asked) return;

        const res = await postAdminApi<BotProcessView>({ path: "bots/processes", body: { bot_id: asked } }).catch(() => null);

        if (open_bot.current != asked || !res?.success || !Array.isArray(res.payload)) return;

        setProcesses(res.payload);
    }, []);

    useEffect(() => {
        setProcesses([]);
        void load();
    }, [bot_id, load]);

    useServerEvent({
        event: "server:bot-process",
        onData: (data: BotProcessChangedData) => {
            if (data.bot_id == bot_id) void load();
        },
    });

    useRefocus({ onRefocus: load });

    const running = processes.some((process) => process.status == "running");

    useEffect(() => {
        if (!running) return;

        const timer = setInterval(load, PollMs);

        return () => clearInterval(timer);
    }, [running, load]);

    return { processes, reload: load };
}
