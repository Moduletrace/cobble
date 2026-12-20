import { useContext, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import { Check, ExternalLink, ListChecks, Pause, Play, RotateCcw } from "lucide-react";
import TaskDetailModal from "@/src/components/general/lazy-task-detail-modal";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import { TaskStatuses } from "@/src/dict/task-dict";
import { AppContext } from "@/src/pages/__root";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import taskPlaceLabel from "@/src/utils/task-place-label";
import type { TaskDetail } from "@/src/types";
import useSessionAnchor from "../(hooks)/use-session-anchor";
import SessionAnchorBar from "./session-anchor-bar";

type Props = {
    task_id: number;
};

/**
 * Pinned above a task's thread: the task, where it stands, and the moves
 * you reach for first (start, pause, done, reopen) plus the task itself.
 */
export default function SessionTaskBar({ task_id }: Props) {
    const { pageProps } = useContext(AppContext);
    const [open, setOpen] = useState(false);
    const { row, setRow, busy, problem, act } = useSessionAnchor<TaskDetail>({
        path: "tasks/get-task",
        query: "task_id",
        id: task_id,
    });

    if (!row) return null;

    const status = row.status || "todo";
    const closed = status == "done" || status == "cancelled";
    const tone = status == "done" ? "success" : status == "blocked" || status == "paused" ? "warning" : "gray";

    const move = ({ to }: { to: string }) =>
        act({
            save: async () => {
                const res = await postAdminApi<TaskDetail>({
                    path: "tasks/save-task",
                    body: { task_id: row.id, status: to },
                });

                /**
                 * The save answers with the task, but not its notes and files.
                 */
                return res.success && res.singleRes ? { ...res, singleRes: { ...row, ...res.singleRes } } : res;
            },
        }).catch(() => {});

    return (
        <>
            <SessionAnchorBar
                icon={<ListChecks size={14} aria-hidden />}
                title={`#${row.id} ${row.title || "Untitled task"}`}
                status={TaskStatuses.find((it) => it.value == status)?.title || "To do"}
                tone={tone}
                subtitle={problem || taskPlaceLabel({ task: row })}
            >
                {closed ? (
                    <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        color="gray"
                        disabled={busy}
                        title="Open the task again"
                        beforeIcon={<RotateCcw size={14} aria-hidden />}
                        onClick={() => move({ to: "todo" })}
                    >
                        Reopen
                    </Button>
                ) : (
                    <>
                        {status == "doing" ? (
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="gray"
                                disabled={busy}
                                title="Park the task"
                                beforeIcon={<Pause size={14} aria-hidden />}
                                onClick={() => move({ to: "paused" })}
                            >
                                Pause
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="gray"
                                disabled={busy}
                                title="Mark the task as being worked on"
                                beforeIcon={<Play size={14} aria-hidden />}
                                onClick={() => move({ to: "doing" })}
                            >
                                Start
                            </Button>
                        )}
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="gray"
                            disabled={busy}
                            title="Mark the task as done"
                            beforeIcon={<Check size={14} aria-hidden />}
                            onClick={() => move({ to: "done" })}
                        >
                            Done
                        </Button>
                    </>
                )}
                <Button
                    type="button"
                    size="small"
                    variant="ghost"
                    color="gray"
                    title="Open the task: its notes, files and status"
                    beforeIcon={<ExternalLink size={14} aria-hidden />}
                    onClick={() => setOpen(true)}
                >
                    Open
                </Button>
            </SessionAnchorBar>
            <TaskDetailModal
                task={open ? row : null}
                can_manage={canManageCrew({ user_types: pageProps?.user_types })}
                onClose={() => setOpen(false)}
                onLoaded={({ task }) => setRow(task)}
                onChanged={({ task }) => setRow(task)}
                onDeleted={() => setOpen(false)}
            />
        </>
    );
}
