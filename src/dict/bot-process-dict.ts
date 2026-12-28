/**
 * Where a bot's background process (`bot_processes`, `start_process`)
 * stands: still going, ended by itself (exit code 0 or another), stopped by
 * the user or the bot, or gone without saying how (the computer restarted,
 * or something killed it).
 */
export const BotProcessStatuses = ["running", "completed", "failed", "cancelled", "lost"] as const;

export type BotProcessStatus = (typeof BotProcessStatuses)[number];

/**
 * Who stopped a cancelled one: only the user's stop is reported to the bot,
 * which already knows about its own.
 */
export const BotProcessStoppers = ["user", "bot"] as const;

export type BotProcessStopper = (typeof BotProcessStoppers)[number];
