import { z } from "zod";
import { BotProcessData } from "@/src/data/bot-process-data";
import grabBotProcess from "@/src/functions/backend/db/bot-processes/grab-bot-process";
import readBotProcess from "@/src/functions/backend/db/bot-processes/read-bot-process";
import type { HarnessTool } from "../../../types";
import describeBotProcess from "./describe-bot-process";
import type { ProcessToolParams } from "./grab-bot-process-tools";

type Args = {
    process_id: number;
    chars?: number;
};

/**
 * The end of a background process's output: from its computer while its log
 * is there, else what was kept when it ended.
 */
export default function readProcessOutputTool({ user_id, bot_id }: ProcessToolParams): HarnessTool<Args> {
    return {
        name: "read_process_output",
        description: `Read the end of what one of your background processes printed so far (ids from list_processes), with how it's doing. For answering the user about it, or finding out why one failed. Don't wait on a running one with it: its report comes by itself when it ends.`,
        schema: z.object({
            process_id: z.number().int().positive(),
            chars: z.number().int().min(500).max(BotProcessData.OutputMaxChars).optional().describe(`How much of the end, ${BotProcessData.OutputChars} characters when left out`),
        }),
        run: async ({ args, signal }) => {
            const process = await grabBotProcess({ process_id: args.process_id, user_id, bot_id });
            const running = process.status == "running";
            const check = await readBotProcess({ process, chars: args.chars, signal }).catch((error) => {
                if (signal?.aborted || running) throw error;

                return null;
            });
            const output = check?.output || process.output || "";
            const state =
                running && check && check.state != "running"
                    ? " (it has just ended: its report is on its way)"
                    : running && !check
                      ? " (its computer is starting up, so its output can't be read yet)"
                      : "";

            return `${describeBotProcess({ process })}${state}\n\nOutput (end):\n${output || "(nothing)"}`;
        },
    };
}
