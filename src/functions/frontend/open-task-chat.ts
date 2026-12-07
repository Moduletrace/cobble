import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";

type Params = {
    task_id: number;
    /**
     * The bot picked for a workspace-wide task; left out for a task with a
     * bot of its own.
     */
    bot_id?: number;
};

/**
 * Opens the chat about a task (`tasks/open-task-chat`, which makes its thread
 * the first time) and goes to it. Resolves with the server's reason when it
 * can't, and never resolves otherwise: the page is leaving.
 */
export default async function openTaskChat({ task_id, bot_id }: Params): Promise<string> {
    const res = await postAdminApi<{ session_id: number; href: string }>({
        path: "tasks/open-task-chat",
        body: { task_id, ...(bot_id ? { bot_id } : {}) },
    });

    if (!res.success || !res.singleRes?.href) {
        return res.msg || "Couldn't open the task's chat.";
    }

    window.location.href = res.singleRes.href;

    return await new Promise<string>(() => {});
}
