import { useState } from "react";
import { Clock } from "lucide-react";
import RoutineDetailModal from "@/src/components/general/routine-detail-modal";
import RoutineEditModal from "@/src/components/general/routine-edit-modal";
import RoutineHandOverModal from "@/src/components/general/routine-hand-over-modal";
import RoutineQuickActions from "@/src/components/general/routine-quick-actions";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import routineState from "@/src/utils/routine-state";
import routineSubtitle from "@/src/utils/routine-subtitle";
import type { CronJobWithNames } from "@/src/types";
import useSessionAnchor from "../(hooks)/use-session-anchor";
import SessionAnchorBar from "./session-anchor-bar";

type Props = {
    cron_job_id: number;
    /**
     * The session on screen.
     */
    session_id?: number;
};

/**
 * Pinned above a routine's thread: the routine, whether it is on and when it
 * runs, with Pause or Resume (Reschedule for a one-off that needs a new time)
 * and Edit at hand. Its title opens the routine itself
 * (`RoutineDetailModal`), where the rest of its actions are.
 */
export default function SessionRoutineBar({ cron_job_id, session_id }: Props) {
    const [opened, setOpened] = useState(false);
    const [editing, setEditing] = useState(false);
    const [handing, setHanding] = useState(false);
    const { row, setRow, busy, problem, act } =
        useSessionAnchor<CronJobWithNames>({
            path: "routines/get-routine",
            query: "cron_job_id",
            id: cron_job_id,
        });

    if (!row) return null;

    const title = row.title || `Routine ${row.id}`;
    const { label } = routineState({ cron_job: row });

    const toggle = () =>
        act({
            save: () =>
                postAdminApi<CronJobWithNames>({
                    path: "routines/update-routine",
                    body: { cron_job_id: row.id, enabled: !row.enabled },
                }),
        }).catch(() => {});

    const remove = async () => {
        if (
            !window.confirm(
                `Delete the routine "${row.title}"? A run already started carries on.`,
            )
        )
            return;

        const res = await postAdminApi({
            path: "routines/delete-routine",
            body: { cron_job_id: row.id },
        });

        /**
         * Its thread stays, without a routine to pin.
         */
        if (res.success) setRow(null);
    };

    return (
        <>
            <SessionAnchorBar
                icon={<Clock size={20} aria-hidden />}
                title={title}
                onOpen={() => setOpened(true)}
                status={label}
                tone={label == "Done" ? "success" : "warning"}
                subtitle={
                    problem ||
                    routineSubtitle({
                        cron_job: row,
                        show_bot: false,
                        show_workspace: false,
                    })
                }
            >
                <RoutineQuickActions
                    cron_job={row}
                    busy={busy}
                    onToggle={toggle}
                    onEdit={() => setEditing(true)}
                    compact
                />
            </SessionAnchorBar>
            <RoutineDetailModal
                cron_job={opened ? row : null}
                busy={busy}
                problem={problem}
                in_session_id={session_id}
                onClose={() => setOpened(false)}
                onToggle={toggle}
                onEdit={() => setEditing(true)}
                onHandOver={() => setHanding(true)}
                onDelete={() => remove().catch(() => {})}
            />
            <RoutineEditModal
                cron_job={editing ? row : undefined}
                onClose={() => setEditing(false)}
                onSaved={({ cron_job }) => {
                    setRow(cron_job);
                    setEditing(false);
                }}
            />
            <RoutineHandOverModal
                cron_job={handing ? row : null}
                onClose={() => setHanding(false)}
                onHandedOver={() => {
                    setHanding(false);
                    setRow(null);
                }}
            />
        </>
    );
}
