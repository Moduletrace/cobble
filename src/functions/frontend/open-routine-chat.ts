import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";

type Params = {
    cron_job_id: number;
};

/**
 * Opens a routine's chat (`routines/open-routine-chat`, which makes its
 * thread when no run has yet) and goes to it. Resolves with the server's
 * reason when it can't, and never resolves otherwise: the page is leaving.
 */
export default async function openRoutineChat({ cron_job_id }: Params): Promise<string> {
    const res = await postAdminApi<{ session_id: number; href: string }>({
        path: "routines/open-routine-chat",
        body: { cron_job_id },
    });

    if (!res.success || !res.singleRes?.href) {
        return res.msg || "Couldn't open the routine's chat.";
    }

    window.location.href = res.singleRes.href;

    return await new Promise<string>(() => {});
}
