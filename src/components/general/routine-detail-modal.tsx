import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { ArrowRightLeft, MessagesSquare, Trash2 } from "lucide-react";
import useRoutineChat from "@/src/hooks/use-routine-chat";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import SettingsStatus from "@/src/pages/admin/settings/(partials)/settings-status";
import type { CronJobWithNames } from "@/src/types";
import relativeTime from "@/src/utils/relative-time";
import routineState from "@/src/utils/routine-state";
import routineTiming from "@/src/utils/routine-timing";
import timeUntil from "@/src/utils/time-until";
import MarkdownText from "./markdown-text";
import RoutineQuickActions from "./routine-quick-actions";
import RowIconButton from "./row-icon-button";
import TaskFactRow from "./task-fact-row";

type Props = {
    /**
     * The routine clicked; open while set.
     */
    cron_job?: CronJobWithNames | null;
    busy?: boolean;
    /**
     * Why the last action here didn't work.
     */
    problem?: string;
    /**
     * The session it was opened over: Chat is left out when that is already
     * the routine's newest thread.
     */
    in_session_id?: number;
    onClose: () => void;
    onToggle: () => void;
    /**
     * Opens the form over this modal.
     */
    onEdit: () => void;
    /**
     * Opens the hand-over over this modal.
     */
    onHandOver: () => void;
    onDelete: () => void;
};

/**
 * A routine opened from its title: whose it is, when it runs and ran, why it
 * last couldn't, and its whole brief, with its actions on top. Reading it is
 * apart from changing it, which is the edit form's.
 */
export default function RoutineDetailModal({
    cron_job,
    busy,
    problem,
    in_session_id,
    onClose,
    onToggle,
    onEdit,
    onHandOver,
    onDelete,
}: Props) {
    const chat = useRoutineChat({ cron_job });
    const title = cron_job?.title || `Routine ${cron_job?.id || ""}`;
    const runs = Number(cron_job?.run_count || 0);
    const error = problem || chat.problem;

    return (
        <AddModalShell
            open={Boolean(cron_job)}
            setOpen={(open) => !open && onClose()}
            title={title}
            description="When this routine runs, and what its bot does each time."
        >
            {cron_job ? (
                <Stack className="mt-4 w-full gap-4! items-stretch">
                    <Row className="w-full gap-1!">
                        <RoutineQuickActions cron_job={cron_job} busy={busy} onToggle={onToggle} onEdit={onEdit} />
                        {in_session_id && in_session_id == cron_job.latest_session_id ? null : (
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="gray"
                                title={`Open ${title}'s chat`}
                                href={chat.href}
                                loading={chat.opening}
                                beforeIcon={<MessagesSquare size={14} aria-hidden />}
                                onClick={chat.open}
                            >
                                Chat
                            </Button>
                        )}
                        <Row className="ml-auto shrink-0 flex-nowrap gap-1!">
                            <RowIconButton
                                icon={ArrowRightLeft}
                                title={`Hand ${title} to another bot`}
                                disabled={busy}
                                onClick={onHandOver}
                            />
                            <RowIconButton icon={Trash2} title={`Delete ${title}`} disabled={busy} onClick={onDelete} />
                        </Row>
                    </Row>
                    {error ? <SettingsStatus status={{ error: true, msg: error }} /> : null}
                    <Stack className="w-full gap-1! items-stretch">
                        <TaskFactRow label="Bot">{cron_job.bot_name || "A removed bot"}</TaskFactRow>
                        <TaskFactRow label="Runs in">{cron_job.workspace_name || "Its own chat"}</TaskFactRow>
                        <TaskFactRow label="State">{routineState({ cron_job }).label || "On"}</TaskFactRow>
                        <TaskFactRow label="Schedule">{routineTiming({ cron_job })}</TaskFactRow>
                        {cron_job.enabled ? (
                            <TaskFactRow label="Next run">
                                {cron_job.next_run_at
                                    ? timeUntil({ at: Number(cron_job.next_run_at) })
                                    : cron_job.run_at
                                      ? "Running"
                                      : "None"}
                            </TaskFactRow>
                        ) : null}
                        <TaskFactRow label="Last run">
                            {cron_job.last_run_at ? relativeTime({ at: Number(cron_job.last_run_at) }) : "Never"}
                        </TaskFactRow>
                        <TaskFactRow label="Runs">
                            {cron_job.max_runs ? `${runs} of ${cron_job.max_runs}` : runs}
                        </TaskFactRow>
                        {cron_job.last_error ? (
                            <TaskFactRow label="Last error">
                                <Span className="text-error break-words min-w-0">{cron_job.last_error}</Span>
                            </TaskFactRow>
                        ) : null}
                    </Stack>
                    {cron_job.instructions ? (
                        <Stack className="w-full gap-2! items-stretch">
                            <Span className="text-sm font-bold leading-5 text-ink">Brief</Span>
                            <MarkdownText text={cron_job.instructions} boxed />
                        </Stack>
                    ) : null}
                </Stack>
            ) : null}
        </AddModalShell>
    );
}
