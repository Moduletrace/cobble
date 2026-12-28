import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import { BotProcessData } from "@/src/data/bot-process-data";
import startBotProcess from "@/src/functions/backend/db/bot-processes/start-bot-process";
import tailFence from "@/src/utils/bot-process/tail-fence";
import { resolveComputerPath } from "@/src/utils/computer-work-dirs";
import type { HarnessTool } from "../../types";
import type { ComputerToolContext } from "./computer-tool-context";
import isDestructiveGit from "./destructive-command";
import hostDirectoryDeleteGuard from "./host-directory-delete-guard";

/**
 * What a process is part of, carried to the reply its report wakes.
 */
export type ProcessOwner = {
    user_id: number;
    job_id: number | null;
    plan_id: number | null;
    ask_id: number | null;
};

type Params = {
    context: ComputerToolContext;
    owner: ProcessOwner;
};

type Args = {
    title: string;
    command: string;
    cwd?: string;
};

/**
 * Starts a command that goes on after the run on its computer: the app
 * watches it, shows it to the user (who can stop it) and wakes the bot with
 * how it ended. Held to the same gates as `computer_bash`.
 */
export default function startProcessTool({ context, owner }: Params): HarnessTool<Args> {
    const { computer, computer_id, dirs, shell_path, redact, bot_id, workspace_id, session_id } = context;

    return {
        name: "start_process",
        description: `Start a long bash command in the background on this computer and end your run without waiting: a render, an encode, a big download, a training or a test suite that takes more than a few minutes. The app watches it. When it ends, how it ended, its exit code and the end of its output arrive in this conversation and wake you to carry on; the user sees it running and can stop it, and you're told that too, with its output up to then. It starts in your folder (${dirs.cwd}) with your envs set and no input, and keeps running through the end of this run. Give one command, or several joined with && so a failure ends it, in the foreground: no nohup, no & and no output redirected away, since what it prints is what you'll be told. Have it print progress, and end by printing where the result is. First make sure it works, with computer_bash on a small piece (one frame, a few seconds). At most ${BotProcessData.MaxRunning} run at once. Not for quick commands (computer_bash), nor for a server that must stay up (propose_service). Once it's started, finish with status "working" and say what is running; don't sit checking on it.`,
        schema: z.object({
            title: z.string().trim().min(1).max(BotProcessData.TitleMaxChars).describe(`What it's doing, for the user, e.g. "Rendering the intro video"`),
            command: z.string().trim().min(1).max(BotProcessData.CommandMaxChars),
            cwd: z.string().max(AppData.BotFilePathMaxChars).optional().describe("Where to start (defaults to your folder)"),
        }),
        run: async ({ args, signal }) => {
            const cwd = args.cwd ? resolveComputerPath({ path: args.cwd, dirs }) : dirs.cwd;

            if (isDestructiveGit({ command: args.command })) {
                throw new Error(`This command would throw uncommitted work away, so it doesn't run in the background. Run that part with computer_bash first (a copy is kept there). Nothing was started.`);
            }

            const gate = await hostDirectoryDeleteGuard({ command: args.command, cwd, context, signal });

            if (gate?.blocked) return gate.blocked;

            const { process, already, ended } = await startBotProcess({
                title: args.title,
                command: args.command,
                cwd,
                computer,
                dirs,
                shell_path,
                computer_id,
                bot_id,
                session_id,
                workspace_id,
                ...owner,
            });

            if (ended) {
                const output = redact(ended.output);

                return [
                    gate?.note || "",
                    `It ended at once with exit code ${ended.exit_code ?? "unknown"}, so nothing is running and no report will follow.`,
                    output ? tailFence({ text: output, max_chars: BotProcessData.ReportOutputChars }) : "It printed nothing.",
                ]
                    .filter(Boolean)
                    .join("\n");
            }

            return [
                gate?.note || "",
                already
                    ? `The same command is already running from this conversation as process #${process.id}, so nothing new was started.`
                    : `Process #${process.id} is running in the background.`,
                `Its report arrives in this conversation when it ends, and wakes you. Finish what doesn't depend on it, then end your run with status "working", saying in a sentence what is running. Don't wait for it or keep checking it.`,
            ]
                .filter(Boolean)
                .join("\n");
        },
    };
}
