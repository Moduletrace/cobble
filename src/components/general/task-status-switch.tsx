import Row from "@moduletrace/twui/layout/Row";
import { TaskStatuses } from "@/src/dict/task-dict";
import TaskStatusOption from "./task-status-option";

type Props = {
    status?: string | null;
    disabled?: boolean;
    onMove: (status: string) => void;
};

/**
 * The statuses set with one click. Blocked needs its reason and cancelled is
 * rare, so both are set from the edit form and show here only while they hold.
 */
const QuickStatuses = ["todo", "doing", "paused", "done"];

/**
 * Where an opened task stands and where it can go, as one switch: the status
 * it's at is the one picked out.
 */
export default function TaskStatusSwitch({ status, disabled, onMove }: Props) {
    const current = status || "todo";

    return (
        <Row role="group" aria-label="Status" className="min-w-0 gap-0.5! rounded-default bg-sunken p-0.5">
            {TaskStatuses.filter((it) => QuickStatuses.includes(it.value) || it.value == current).map((it) => (
                <TaskStatusOption
                    key={it.value}
                    title={it.title}
                    value={it.value}
                    selected={it.value == current}
                    disabled={disabled}
                    onPick={onMove}
                />
            ))}
        </Row>
    );
}
