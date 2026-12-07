import { useContext, useEffect, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import { ListChecks } from "lucide-react";
import TaskDetailModal from "@/src/components/general/lazy-task-detail-modal";
import MarkdownText from "@/src/components/general/markdown-text";
import { TaskStatuses } from "@/src/dict/task-dict";
import { AppContext } from "@/src/pages/__root";
import type { TaskDetail } from "@/src/types";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import taskPlaceLabel from "@/src/utils/task-place-label";
import RefCardShell from "./ref-card-shell";

type Props = {
    /**
     * The task the session is the chat about (`bot_sessions.task_id`).
     */
    task_id: number;
};

/**
 * The card a task's own chat thread opens with: the task it is about, where it
 * stands, who has it, its brief, and a button that opens the whole task in its
 * modal. Read when the thread shows it, so it says where the task stands now.
 */
export default function TaskThreadCard({ task_id }: Props) {
    const { pageProps } = useContext(AppContext);
    const [task, setTask] = useState<TaskDetail | null>(null);
    const [problem, setProblem] = useState<string>();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let live = true;

        setTask(null);
        setProblem(undefined);

        fetchApi<{}, APIResponseObject<TaskDetail>>(`/api/admin/tasks/get-task?task_id=${task_id}`, { method: "GET" })
            .catch(() => null)
            .then((res) => {
                if (!live) return;

                if (!res?.success || !res.singleRes) {
                    setProblem(res?.msg || "Couldn't read the task.");
                    return;
                }

                setTask(res.singleRes);
            });

        return () => {
            live = false;
        };
    }, [task_id]);

    const status = task?.status || "todo";
    const status_title = TaskStatuses.find((it) => it.value == status)?.title || "To do";
    const tone = status == "done" ? "success" : status == "blocked" ? "warning" : "gray";

    return (
        <>
            <RefCardShell
                icon={<ListChecks size={14} aria-hidden />}
                title={task ? `#${task.id} ${task.title || "Untitled task"}` : `Task ${task_id}`}
                status={task ? status_title : problem ? "Unavailable" : "Loading"}
                tone={task ? tone : "gray"}
                description={
                    task
                        ? `This chat is about this task · ${taskPlaceLabel({ task })}`
                        : problem || "Reading the task..."
                }
            >
                {task?.status == "blocked" && task.blocked_reason ? (
                    <Span className="text-[13px] leading-[18px] text-ink">{`Waiting on you: ${task.blocked_reason}`}</Span>
                ) : null}
                {task?.description ? <MarkdownText text={task.description} boxed /> : null}
                {task ? (
                    <Row className="w-full justify-end">
                        <Button
                            title="Open the task: its notes, files and status"
                            type="button"
                            variant="outlined"
                            color="gray"
                            size="small"
                            onClick={() => setOpen(true)}
                        >
                            Open task
                        </Button>
                    </Row>
                ) : null}
            </RefCardShell>
            <TaskDetailModal
                task={open && task ? task : null}
                can_manage={canManageCrew({ user_types: pageProps?.user_types })}
                onClose={() => setOpen(false)}
                onLoaded={({ task: loaded }) => setTask(loaded)}
                onChanged={({ task: saved }) => setTask(saved)}
                onDeleted={() => {
                    setOpen(false);
                    setTask(null);
                    setProblem("This task was deleted.");
                }}
            />
        </>
    );
}
