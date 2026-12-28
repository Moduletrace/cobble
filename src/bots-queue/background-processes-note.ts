import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import describeBotProcess from "@/src/harness/tools/bot/processes/describe-bot-process";

type Params = {
    /**
     * The bot's running ones for this user (`grabRunningBotProcesses`).
     */
    processes: BUN_SQLITE_COBBLE_BOT_PROCESSES[];
    session_id: number | string;
};

/**
 * What the bot has running in the background, so it neither starts the same
 * work again nor says it is done. Empty when nothing is.
 */
export default function backgroundProcessesNote({ processes, session_id }: Params) {
    if (!processes.length) return "";

    const lines = processes.map(
        (process) =>
            `- ${describeBotProcess({ process })}${Number(process.session_id) == Number(session_id) ? "" : " (started from another conversation, where it reports)"}`,
    );

    return `# Your background processes

${lines.join("\n")}

These are still running, and each one's report arrives by itself when it ends. Never say one is finished before that, and never start the same work beside it. When the user asks how one is going, look with read_process_output; stop one with stop_process when they ask.`;
}

/**
 * For the reply a background process's report woke.
 */
export const ProcessReportNote = ({ process_id }: { process_id: number }) => `# A background process reported back

The latest report above is from process #${process_id}, which you started: the app wrote it, with the end of what the process printed. Carry on from there in this reply. Several can report close together and share this reply: answer every report above you haven't answered yet. Finished: check that the result is really there before calling it done (import_file brings a file from the computer into yours to hand over; anything more on the computer goes to a run, send_reply with work). Failed or gone: say why from its output, read_process_output has more, and fix it or ask, never restart it blindly. Stopped by the user: they meant it. Say how far it got and what exists, and don't start it again unless they ask.`;
