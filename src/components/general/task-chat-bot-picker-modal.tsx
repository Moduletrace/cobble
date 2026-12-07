import { useEffect, useState } from "react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { TaskChatBot } from "@/src/types";
import openTaskChat from "@/src/functions/frontend/open-task-chat";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import TaskChatBotRow from "./task-chat-bot-row";

type Props = {
    open: boolean;
    setOpen: (open: boolean) => void;
    task_id: number;
    title?: string | null;
    workspace_name?: string | null;
};

/**
 * Picks the bot to chat with about a task no one bot has (a workspace-wide
 * task): the bots the user chats with in its workspace, loaded when it
 * opens. Picking one opens the task's thread with that bot.
 */
export default function TaskChatBotPickerModal({ open, setOpen, task_id, title, workspace_name }: Props) {
    const [bots, setBots] = useState<TaskChatBot[]>();
    const [opening, setOpening] = useState<number>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        if (!open) return;

        let live = true;

        setBots(undefined);
        setError(undefined);

        postAdminApi<TaskChatBot>({ path: "tasks/task-chat-bots", body: { task_id } }).then((res) => {
            if (!live) return;

            if (!res.success) {
                setError(res.msg || "Couldn't load the bots.");
                setBots([]);
                return;
            }

            setBots((res.payload || []) as TaskChatBot[]);
        });

        return () => {
            live = false;
        };
    }, [open, task_id]);

    const pick = async ({ bot }: { bot: TaskChatBot }) => {
        if (opening) return;

        setOpening(bot.id);
        setError(undefined);

        const reason = await openTaskChat({ task_id, bot_id: bot.id });

        setOpening(undefined);
        setError(reason);
    };

    return (
        <AddModalShell
            open={open}
            setOpen={setOpen}
            title="Chat about this task"
            description={`${title ? `"${title}" is` : "This task is"} workspace-wide: pick the bot${workspace_name ? ` in ${workspace_name}` : ""} to talk it through with. Each bot keeps its own thread for the task.`}
        >
            <Stack className="w-full mt-4 gap-1! items-stretch">
                {!bots ? (
                    <Span className="py-4 text-[13px] leading-[18px] text-ink-secondary">Loading the bots...</Span>
                ) : bots.length ? (
                    bots.map((bot) => (
                        <TaskChatBotRow
                            key={bot.id}
                            bot={bot}
                            loading={opening == bot.id}
                            disabled={Boolean(opening)}
                            onPick={() => pick({ bot }).catch(() => {})}
                        />
                    ))
                ) : (
                    <Span className="py-4 text-[13px] leading-[18px] text-ink-secondary">
                        You don't chat with any bot in this workspace.
                    </Span>
                )}
                {error ? (
                    <Span role="status" className="text-[13px] leading-[18px] text-ink-secondary">
                        {error}
                    </Span>
                ) : null}
            </Stack>
        </AddModalShell>
    );
}
