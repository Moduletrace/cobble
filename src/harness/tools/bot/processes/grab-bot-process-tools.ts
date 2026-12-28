import type { HarnessTool } from "../../../types";
import listProcessesTool from "./list-processes-tool";
import readProcessOutputTool from "./read-process-output-tool";
import stopProcessTool from "./stop-process-tool";

export type ProcessToolParams = {
    user_id: number | string;
    bot_id: number | string;
};

/**
 * What a run does with the background processes it, or an earlier run of
 * the bot for this user, started (`start_process`, a task run's tool on its
 * computer).
 */
export default function grabBotProcessTools(params: ProcessToolParams): HarnessTool[] {
    return [listProcessesTool(params), readProcessOutputTool(params), stopProcessTool(params)];
}
