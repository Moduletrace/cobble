import { useContext, useState } from "react";
import { AppContext } from "@/src/pages/__root";
import type { CronJobWithNames } from "@/src/types";
import useSettingsList from "@/src/pages/admin/settings/(hooks)/use-settings-list";
import SettingsGroup from "@/src/pages/admin/settings/(partials)/settings-group";
import SettingsList from "@/src/pages/admin/settings/(partials)/settings-list";
import SettingsStatus from "@/src/pages/admin/settings/(partials)/settings-status";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import RoutineDetailModal from "@/src/components/general/routine-detail-modal";
import RoutineEditModal from "@/src/components/general/routine-edit-modal";
import RoutineHandOverModal from "@/src/components/general/routine-hand-over-modal";
import RoutineRow from "@/src/components/general/routine-row";

/**
 * Every routine the user's bots have: chat with the bot, pause or resume
 * one, edit it, hand it to another bot, delete it. Bots create them when asked in chat.
 */
export default function RoutinesSection() {
    const { pageProps } = useContext(AppContext);
    const { items, setItems, busy, status, setStatus, remove } = useSettingsList({
        items: pageProps?.cron_jobs || [],
    });
    const [opened_id, setOpenedId] = useState<number>();
    const [editing, setEditing] = useState<CronJobWithNames>();
    const [handing, setHanding] = useState<CronJobWithNames>();

    const replace = ({ cron_job }: { cron_job: CronJobWithNames }) =>
        setItems((prev) => prev.map((item) => (item.id == cron_job.id ? cron_job : item)));

    const toggle = async ({ cron_job }: { cron_job: CronJobWithNames }) => {
        setStatus(undefined);

        const res = await postAdminApi<CronJobWithNames>({
            path: "routines/update-routine",
            body: { cron_job_id: cron_job.id, enabled: !cron_job.enabled },
        });

        if (!res.success || !res.singleRes) {
            setStatus({ error: true, msg: res.msg || "That didn't work." });
            return;
        }

        replace({ cron_job: res.singleRes });
        setStatus({ success: true, msg: res.msg });
    };

    const drop = ({ cron_job }: { cron_job: CronJobWithNames }) =>
        remove({
            id: cron_job.id,
            path: "routines/delete-routine",
            body: { cron_job_id: cron_job.id },
            confirm: `Delete the routine "${cron_job.title}"? A run already started carries on, and its thread stays in the bot's sessions.`,
        });

    const opened: CronJobWithNames | undefined = items.find((item) => item.id == opened_id);

    return (
        <SettingsGroup
            title="Your routines"
            description={`Ask any bot to set one up, e.g. "Every weekday at 9, sum up my inbox." Each run is a task, and its messages land in the routine's own thread, which you can open and chat in like any session.`}
        >
            <SettingsList is_empty={!items.length} empty="No routines yet.">
                {items.map((cron_job) => (
                    <RoutineRow
                        key={cron_job.id}
                        cron_job={cron_job}
                        busy={busy}
                        onToggle={() => toggle({ cron_job })}
                        onEdit={() => setEditing(cron_job)}
                        onOpen={() => setOpenedId(Number(cron_job.id))}
                        onHandOver={() => setHanding(cron_job)}
                        onDelete={() => drop({ cron_job })}
                    />
                ))}
            </SettingsList>
            <SettingsStatus status={status} />
            <RoutineDetailModal
                cron_job={opened}
                busy={busy}
                problem={status?.error ? status.msg : undefined}
                onClose={() => setOpenedId(undefined)}
                onToggle={() => opened && toggle({ cron_job: opened })}
                onEdit={() => setEditing(opened)}
                onHandOver={() => setHanding(opened)}
                onDelete={() => opened && drop({ cron_job: opened })}
            />
            <RoutineEditModal
                cron_job={editing}
                onClose={() => setEditing(undefined)}
                onSaved={({ cron_job }) => {
                    replace({ cron_job });
                    setEditing(undefined);
                    setStatus({ success: true, msg: "Saved." });
                }}
            />
            <RoutineHandOverModal
                cron_job={handing}
                onClose={() => setHanding(undefined)}
                onHandedOver={({ saved, msg }) => {
                    replace({ cron_job: saved });
                    setHanding(undefined);
                    setStatus({ success: true, msg });
                }}
            />
        </SettingsGroup>
    );
}
