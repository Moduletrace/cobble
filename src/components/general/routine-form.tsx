import { useState } from "react";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import Select from "@moduletrace/twui/form/Select";
import CodeEditor from "@/src/components/general/code-editor";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import describeCronSchedule from "@/src/utils/describe-cron-schedule";
import datetimeLocalValue from "@/src/utils/datetime-local-value";
import type { CronJobWithNames } from "@/src/types";

type Props = {
    cron_job: CronJobWithNames;
    onCancel: () => void;
    onSaved: (params: { cron_job: CronJobWithNames }) => void;
};

type RoutineKind = "repeat" | "once";

const RoutineKindOptions: { value: RoutineKind; title: string }[] = [
    { value: "repeat", title: "On a schedule" },
    { value: "once", title: "Once" },
];

/**
 * A routine's name, when it runs (a cron expression in UTC, or once at a
 * date and time in the user's own time zone) and brief. The routines page
 * and the conversation's routines modal both edit with it. A one-off is
 * sent its time only when it changed, so a one-off whose time has passed
 * keeps its name and brief editable; a new time turns it back on.
 */
export default function RoutineForm({ cron_job, onCancel, onSaved }: Props) {
    const [title, setTitle] = useState(cron_job.title || "");
    const [kind, setKind] = useState<RoutineKind>(cron_job.run_at ? "once" : "repeat");
    const [schedule, setSchedule] = useState(cron_job.schedule || "");
    const [run_at, setRunAt] = useState(
        cron_job.run_at ? datetimeLocalValue({ at: Number(cron_job.run_at) }) : "",
    );
    const [instructions, setInstructions] = useState(
        cron_job.instructions || "",
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const schedule_words = describeCronSchedule({ schedule });

    const submit = async () => {
        if (loading) return;

        const run_at_ms = run_at ? new Date(run_at).getTime() : NaN;

        if (kind == "once" && !Number.isFinite(run_at_ms)) {
            setError("Pick the date and time it runs.");
            return;
        }

        if (!window.confirm(`Save ${title || "this routine"}?`)) return;

        setLoading(true);
        setError(undefined);

        const timing =
            kind == "once"
                ? run_at_ms != Number(cron_job.run_at || 0)
                    ? { run_at: run_at_ms }
                    : {}
                : { schedule };

        const res = await postAdminApi<CronJobWithNames>({
            path: "routines/update-routine",
            body: { cron_job_id: cron_job.id, title, instructions, ...timing },
        });

        setLoading(false);

        if (!res.success || !res.singleRes) {
            setError(res.msg || "Couldn't save the routine.");
            return;
        }

        onSaved({ cron_job: res.singleRes });
    };

    return (
        <Form className="w-full gap-4! items-stretch pt-4" onSubmit={submit}>
            <Input
                id="routine-title"
                title="Name"
                label="Name"
                showLabel
                autoComplete="off"
                defaultValue={title}
                onChange={(e) => setTitle(e.target.value)}
            />
            <Select
                id="routine-kind"
                title="Runs"
                label="Runs"
                showLabel
                options={RoutineKindOptions.map((option) => ({ ...option, default: option.value == kind }))}
                changeHandler={(value) => setKind(String(value) as RoutineKind)}
            />
            {kind == "once" ? (
                <Input
                    id="routine-run-at"
                    title="When"
                    label="When"
                    showLabel
                    type="datetime-local"
                    defaultValue={run_at}
                    info="Your own time. It runs once then and deletes itself when the run succeeds; if the run fails, give it a new time here."
                    onChange={(e) => setRunAt(e.target.value)}
                />
            ) : (
                <Input
                    id="routine-schedule"
                    title="Schedule"
                    label="Schedule"
                    showLabel
                    autoComplete="off"
                    placeholder="0 9 * * MON-FRI"
                    defaultValue={schedule}
                    info={`${schedule_words ? `${schedule_words}. ` : ""}Cron, in UTC: minute hour day month weekday, or @hourly, @daily, @weekly.`}
                    onChange={(e) => setSchedule(e.target.value)}
                />
            )}
            <CodeEditor
                mode="markdown"
                className="h-[300px]"
                title="Brief"
                content={instructions}
                info={kind == "once" ? "What the bot does at its run, and how it knows it's done." : "What the bot does at every run, and how it knows it's done."}
                onChange={(value) => setInstructions(value)}
            />
            <AddFormActions
                submit_label="Save"
                loading={loading}
                error={error}
                onCancel={onCancel}
            />
        </Form>
    );
}
