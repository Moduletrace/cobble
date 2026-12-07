import { lazy, Suspense, type ComponentProps } from "react";

/**
 * The task modal carries the whole task panel (hand-over, subtasks, files,
 * edit): none of it is needed until a task is opened, so it loads as its own
 * chunk rather than with the conversation.
 */
const TaskDetailModal = lazy(() => import("./task-detail-modal"));

type Props = ComponentProps<typeof TaskDetailModal>;

/**
 * `TaskDetailModal` with the same props, rendering nothing while no task is
 * open and loading the modal on the first open.
 */
export default function LazyTaskDetailModal(props: Props) {
    if (!props.task) return null;

    return (
        <Suspense fallback={null}>
            <TaskDetailModal {...props} />
        </Suspense>
    );
}
