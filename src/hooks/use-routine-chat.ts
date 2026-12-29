import { useState } from "react";
import openRoutineChat from "@/src/functions/frontend/open-routine-chat";
import type { CronJobWithNames } from "@/src/types";
import conversationHref from "@/src/utils/conversation-href";

type Params = {
    cron_job?: CronJobWithNames | null;
};

/**
 * The way to a routine's chat: a link to its newest thread, or `open`, which
 * makes the thread first when it has none yet. `problem` is why it couldn't.
 */
export default function useRoutineChat({ cron_job }: Params) {
    const [opening, setOpening] = useState(false);
    const [problem, setProblem] = useState<string>();

    const href = cron_job?.latest_session_id
        ? conversationHref({
              bot_id: cron_job.bot_id!,
              workspace_id: cron_job.workspace_id,
              session_id: cron_job.latest_session_id,
          })
        : undefined;

    const open = async () => {
        if (opening || !cron_job?.id) return;

        setOpening(true);
        setProblem(undefined);

        const msg = await openRoutineChat({ cron_job_id: Number(cron_job.id) }).catch(
            () => "Couldn't open the routine's chat.",
        );

        setProblem(msg);
        setOpening(false);
    };

    return { href, open: href ? undefined : open, opening, problem };
}
