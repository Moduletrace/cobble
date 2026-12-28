import { z } from "zod";
import grabBotProcess from "@/src/functions/backend/db/bot-processes/grab-bot-process";
import stopBotProcess from "@/src/functions/backend/db/bot-processes/stop-bot-process";
import type { HarnessTool } from "../../../types";
import describeBotProcess from "./describe-bot-process";
import type { ProcessToolParams } from "./grab-bot-process-tools";

type Args = {
    process_id: number;
};

/**
 * Ends one of the bot's background processes. Its answer carries what it had
 * printed, so no report follows.
 */
export default function stopProcessTool({ user_id, bot_id }: ProcessToolParams): HarnessTool<Args> {
    return {
        name: "stop_process",
        description: `Stop one of your background processes (ids from list_processes) and everything it started. Its work so far stays, unfinished. Only when the user asked for it, or when it's plainly doing the wrong thing: say so if you stop one. You get its output up to then here, and no report follows.`,
        schema: z.object({ process_id: z.number().int().positive() }),
        run: async ({ args }) => {
            const process = await grabBotProcess({ process_id: args.process_id, user_id, bot_id });

            if (process.status != "running") return `Nothing to stop. ${describeBotProcess({ process })}.`;

            const stopped = await stopBotProcess({ process, stopped_by: "bot" });

            return `${describeBotProcess({ process: stopped })}.\n\nOutput (end):\n${stopped.output || "(nothing)"}`;
        },
    };
}
