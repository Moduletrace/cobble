import { useState } from "react";
import HandOverForm from "@/src/components/general/hand-over-form";
import RoutineEditModal from "@/src/components/general/routine-edit-modal";
import RoutineRow from "@/src/components/general/routine-row";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import type { CronJobWithNames } from "@/src/types";
import useSessionAnchor from "../(hooks)/use-session-anchor";
import SessionAnchorFrame from "./session-anchor-frame";

type Props = {
    cron_job_id: number;
};

/**
 * Pinned above a routine's thread: the routine's own list row, so its title
 * opens it for editing and its menu holds what the routines modal's does
 * (Thread, Pause or Resume, Edit, Hand over, Delete).
 */
export default function SessionRoutineBar({ cron_job_id }: Props) {
    const [editing, setEditing] = useState(false);
    const [handing, setHanding] = useState(false);
    const { row, setRow, busy, problem, act } = useSessionAnchor<CronJobWithNames>({
        path: "routines/get-routine",
        query: "cron_job_id",
        id: cron_job_id,
    });

    if (!row) return null;

    const remove = async () => {
        if (!window.confirm(`Delete the routine "${row.title}"? A run already started carries on.`)) return;

        const res = await postAdminApi({ path: "routines/delete-routine", body: { cron_job_id: row.id } });

        /**
         * Its thread stays, without a routine to pin.
         */
        if (res.success) setRow(null);
    };

    return (
        <>
            <SessionAnchorFrame>
                <RoutineRow
                    cron_job={problem ? { ...row, last_error: problem } : row}
                    compact
                    busy={busy}
                    onToggle={() =>
                        act({
                            save: () =>
                                postAdminApi<CronJobWithNames>({
                                    path: "routines/update-routine",
                                    body: { cron_job_id: row.id, enabled: !row.enabled },
                                }),
                        }).catch(() => {})
                    }
                    onEdit={() => setEditing(true)}
                    onOpen={() => setEditing(true)}
                    onHandOver={() => setHanding(true)}
                    onDelete={() => remove().catch(() => {})}
                />
            </SessionAnchorFrame>
            <RoutineEditModal
                cron_job={editing ? row : undefined}
                onClose={() => setEditing(false)}
                onSaved={({ cron_job }) => {
                    setRow(cron_job);
                    setEditing(false);
                }}
            />
            <AddModalShell
                open={handing}
                setOpen={(open) => !open && setHanding(false)}
                title={`Hand over ${row.title || "the routine"}`}
                description="It keeps its schedule and where it runs. Its thread stays with the bot it was in; the new bot starts a thread of its own."
            >
                <HandOverForm<CronJobWithNames>
                    key={row.id}
                    what={`"${row.title}"`}
                    targets_path="routines/hand-over-targets"
                    submit_path="routines/hand-over-routine"
                    body={{ cron_job_id: row.id }}
                    onCancel={() => setHanding(false)}
                    onHandedOver={() => {
                        setHanding(false);
                        setRow(null);
                    }}
                />
            </AddModalShell>
        </>
    );
}
