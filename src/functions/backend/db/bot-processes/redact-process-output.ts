import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import maskPasswordFieldValues from "@/src/utils/mask-password-field-values";
import redactSecrets from "@/src/utils/redact-secrets";
import grabComputerEnvs from "../envs/grab-computer-envs";

type Params = {
    process: BUN_SQLITE_COBBLE_BOT_PROCESSES;
    text: string;
};

/**
 * A process's output with the secrets its run was given hidden, before it is
 * stored, shown or read by a model.
 */
export default async function redactProcessOutput({ process, text }: Params) {
    if (!text) return "";

    const envs = await grabComputerEnvs({
        computer_id: Number(process.computer_id),
        bot_id: Number(process.bot_id),
        user_id: Number(process.user_id),
        workspace_id: Number(process.workspace_id) || null,
    });

    return maskPasswordFieldValues({ text: redactSecrets({ text, secrets: envs.filter((env) => env.secret) }) });
}
