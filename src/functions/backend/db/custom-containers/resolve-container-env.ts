import type { CustomContainerEnvRef } from "@/src/schemas/custom-container-schema";
import grabAllEnvs from "../envs/grab-all-envs";

/**
 * A container's env read from the install's general envs (Settings >
 * Environment): each variable's value from the env its reference names.
 * Returns the values by variable name and the keys that aren't set.
 */
export default async function resolveContainerEnv({ refs }: { refs: CustomContainerEnvRef[] }) {
    const general = (await grabAllEnvs()).filter((env) => env.paradigm == "general");
    const env: Record<string, string> = {};
    const missing: string[] = [];

    for (const ref of refs) {
        const found = general.find((item) => item.key == ref.key);

        if (found) env[ref.name] = found.value;
        else if (!missing.includes(ref.key)) missing.push(ref.key);
    }

    return { env, missing };
}
