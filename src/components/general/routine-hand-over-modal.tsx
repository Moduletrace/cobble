import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import type { CronJobWithNames } from "@/src/types";
import HandOverForm from "./hand-over-form";

type Props = {
    /**
     * Open while set.
     */
    cron_job?: CronJobWithNames | null;
    onClose: () => void;
    onHandedOver: (params: { saved: CronJobWithNames; msg: string }) => void;
};

/**
 * Hands a routine to another bot, in a modal that stacks on whatever it was
 * opened from (the routine's own modal, a list) and leaves that open.
 */
export default function RoutineHandOverModal({ cron_job, onClose, onHandedOver }: Props) {
    return (
        <AddModalShell
            open={Boolean(cron_job)}
            setOpen={(open) => !open && onClose()}
            title={`Hand over ${cron_job?.title || "the routine"}`}
            description="It keeps its schedule and where it runs. Its thread stays with the bot it was in; the new bot starts a thread of its own."
        >
            {cron_job ? (
                <HandOverForm<CronJobWithNames>
                    key={cron_job.id}
                    what={`"${cron_job.title}"`}
                    targets_path="routines/hand-over-targets"
                    submit_path="routines/hand-over-routine"
                    body={{ cron_job_id: cron_job.id }}
                    onCancel={onClose}
                    onHandedOver={onHandedOver}
                />
            ) : null}
        </AddModalShell>
    );
}
