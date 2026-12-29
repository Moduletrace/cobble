import Button from "@moduletrace/twui/layout/Button";
import { CalendarClock, Pause, Pencil, Play } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { CronJobWithNames } from "@/src/types";
import routineState from "@/src/utils/routine-state";

type Props = {
    cron_job: CronJobWithNames;
    busy?: boolean;
    onToggle: () => void;
    onEdit: () => void;
    /**
     * In a narrow bar: Edit is left to the routine's own modal on a phone,
     * where it would squeeze the title out.
     */
    compact?: boolean;
};

/**
 * What you reach for first on a routine: Pause or Resume and Edit, or
 * Reschedule alone (which edits it) for a one-off that needs a new time.
 */
export default function RoutineQuickActions({ cron_job, busy, onToggle, onEdit, compact }: Props) {
    const title = cron_job.title || `Routine ${cron_job.id}`;
    const { needs_time } = routineState({ cron_job });

    if (needs_time) {
        return (
            <Button
                type="button"
                size="small"
                variant="outlined"
                color="gray"
                disabled={busy}
                title={`Give ${title} a new time to run`}
                beforeIcon={<CalendarClock size={14} aria-hidden />}
                onClick={onEdit}
            >
                Reschedule
            </Button>
        );
    }

    return (
        <>
            <Button
                type="button"
                size="small"
                variant="outlined"
                color="gray"
                disabled={busy}
                title={cron_job.enabled ? `Pause ${title}` : `Resume ${title}`}
                beforeIcon={cron_job.enabled ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
                onClick={onToggle}
            >
                {cron_job.enabled ? "Pause" : "Resume"}
            </Button>
            <Button
                type="button"
                size="small"
                variant="outlined"
                color="gray"
                disabled={busy}
                title={`Edit ${title}`}
                beforeIcon={<Pencil size={14} aria-hidden />}
                onClick={onEdit}
                className={twMerge(compact && "hidden md:flex")}
            >
                Edit
            </Button>
        </>
    );
}
