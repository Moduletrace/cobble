import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import type { BotProcessChangedData } from "@/src/types";
import { sendToUser } from "@/src/websocket/(functions)/send-to-user";

/**
 * Tells the open tabs of the user a background process belongs to that it
 * started or ended, so the bar over the bot's conversations reads its list
 * again.
 */
export default function pushBotProcess({ process }: { process: Pick<BUN_SQLITE_COBBLE_BOT_PROCESSES, "id" | "bot_id" | "user_id"> }) {
    const data: BotProcessChangedData = { process_id: Number(process.id), bot_id: Number(process.bot_id) };

    sendToUser({ user_id: Number(process.user_id), data: { event: "server:bot-process", data } });
}
