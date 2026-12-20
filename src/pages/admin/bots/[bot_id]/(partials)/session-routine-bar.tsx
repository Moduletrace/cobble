import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import { CalendarClock, Pause, Pencil, Play } from "lucide-react";
import RoutineEditModal from "@/src/components/general/routine-edit-modal";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import routineSubtitle from "@/src/utils/routine-subtitle";
import type { CronJobWithNames } from "@/src/types";
import useSessionAnchor from "../(hooks)/use-session-anchor";
import SessionAnchorBar from "./session-anchor-bar";

type Props = {
    cron_job_id: number;
};

/**
 * Pinned above a routine's thread: the routine, when it runs next, and
 * Pause or Resume and Edit without leaving the chat.
 */
export default function SessionRoutineBar({ cron_job_id }: Props) {
    const [editing, setEditing] = useState(false);
    const { row, setRow, busy, problem, act } = useSessionAnchor<CronJobWithNames>({
        path: "routines/get-routine",
        query: "cron_job_id",
        id: cron_job_id,
    });

    if (!row) return null;

    const title = row.title || `Routine ${row.id}`;
    const done = Boolean(row.max_runs && Number(row.run_count || 0) >= row.max_runs);
    const status = row.enabled ? undefined : done ? "Done" : "Paused";

    return (
        <>
            <SessionAnchorBar
                icon={<CalendarClock size={14} aria-hidden />}
                title={title}
                status={status}
                tone={row.enabled ? "gray" : "warning"}
                subtitle={problem || routineSubtitle({ cron_job: row, show_bot: false, show_workspace: false })}
            >
                <Button
                    type="button"
                    size="small"
                    variant="outlined"
                    color="gray"
                    disabled={busy}
                    title={row.enabled ? `Pause ${title}` : `Resume ${title}`}
                    beforeIcon={row.enabled ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
                    onClick={() =>
                        act({
                            save: () =>
                                postAdminApi<CronJobWithNames>({
                                    path: "routines/update-routine",
                                    body: { cron_job_id: row.id, enabled: !row.enabled },
                                }),
                        }).catch(() => {})
                    }
                >
                    {row.enabled ? "Pause" : "Resume"}
                </Button>
                <Button
                    type="button"
                    size="small"
                    variant="ghost"
                    color="gray"
                    title={`Edit ${title}`}
                    beforeIcon={<Pencil size={14} aria-hidden />}
                    onClick={() => setEditing(true)}
                >
                    Edit
                </Button>
            </SessionAnchorBar>
            <RoutineEditModal
                cron_job={editing ? row : undefined}
                onClose={() => setEditing(false)}
                onSaved={({ cron_job }) => {
                    setRow(cron_job);
                    setEditing(false);
                }}
            />
        </>
    );
}
