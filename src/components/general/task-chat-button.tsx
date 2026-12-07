import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import { MessageSquare } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { TaskDetail } from "@/src/types";
import openTaskChat from "@/src/functions/frontend/open-task-chat";
import TaskChatBotPickerModal from "./task-chat-bot-picker-modal";

type Props = {
    task: TaskDetail;
    disabled?: boolean;
    /**
     * Where the reason goes when the chat can't open.
     */
    onProblem: (msg: string) => void;
    className?: string;
};

/**
 * Opens the chat about a task, in a thread of its own: with the bot that has
 * it, or for a workspace-wide task, the bot picked in the modal it opens.
 */
export default function TaskChatButton({ task, disabled, onProblem, className }: Props) {
    const [picking, setPicking] = useState(false);
    const [opening, setOpening] = useState(false);

    const open = async () => {
        if (opening) return;

        if (!task.bot_id) {
            setPicking(true);
            return;
        }

        setOpening(true);
        const reason = await openTaskChat({ task_id: Number(task.id) });
        setOpening(false);
        onProblem(reason);
    };

    return (
        <>
            <Button
                title={
                    task.bot_id
                        ? `Chat with ${task.bot_name || "its bot"} about this task, in a thread of its own`
                        : "Pick a bot in the workspace to chat with about this task"
                }
                type="button"
                variant="ghost"
                color="gray"
                size="small"
                loading={opening}
                disabled={disabled || opening}
                onClick={() => open().catch(() => {})}
                className={twMerge("px-2! text-[12px] gap-1!", className)}
            >
                <MessageSquare size={13} />
                Chat
            </Button>
            {task.bot_id ? null : (
                <TaskChatBotPickerModal
                    open={picking}
                    setOpen={setPicking}
                    task_id={Number(task.id)}
                    title={task.title}
                    workspace_name={task.workspace_name}
                />
            )}
        </>
    );
}
