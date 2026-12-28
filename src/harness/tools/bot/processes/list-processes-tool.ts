import BunSQLite from "@moduletrace/bun-sqlite";
import { z } from "zod";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import type { HarnessTool } from "../../../types";
import describeBotProcess from "./describe-bot-process";
import type { ProcessToolParams } from "./grab-bot-process-tools";

const ListedCount = 15;

/**
 * The bot's background processes for this user, running ones first.
 */
export default function listProcessesTool({ user_id, bot_id }: ProcessToolParams): HarnessTool<Record<string, never>> {
    return {
        name: "list_processes",
        description: `List the background processes you started for this user (start_process), wherever you started them: the running ones, then the latest that ended. Use it when the user asks how one is going, or before starting the same work again.`,
        schema: z.object({}),
        run: async () => {
            const rows =
                (
                    await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
                        sql: `SELECT * FROM bot_processes WHERE bot_id = ? AND user_id = ? ORDER BY status = 'running' DESC, id DESC LIMIT ?`,
                        values: [Number(bot_id), Number(user_id), ListedCount],
                    })
                ).payload || [];

            if (!rows.length) return "You have no background processes for this user.";

            return rows.map((process) => `- ${describeBotProcess({ process })}`).join("\n");
        },
    };
}
