import type { PagePropsType } from "@/src/types";
import type { BunextPageServerFn } from "@moduletrace/bunext/types";
import { SettingsDefaultPath } from "@/src/dict/settings-pages-dict";
import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabCustomContainers from "@/src/functions/backend/db/custom-containers/grab-custom-containers";
import grabAllEnvs from "@/src/functions/backend/db/envs/grab-all-envs";
import grabSettingsServerProps from "../(functions)/grab-settings-server-props";

/**
 * Super admins only: a container runs any image on the host machine.
 * Everyone else lands on the general settings.
 */
export const server: BunextPageServerFn<PagePropsType> = async (params) => {
    const settings = await grabSettingsServerProps(params);

    if (!settings.props) return settings;

    const user = await grabSuperAdminUser({ req: params.req });

    if (!user?.id) {
        return { redirect: { destination: SettingsDefaultPath, permanent: false } };
    }

    return {
        props: {
            ...settings.props,
            custom_containers: await grabCustomContainers(),
            container_env_keys: (await grabAllEnvs())
                .filter((env) => env.paradigm == "general")
                .map((env) => ({ key: env.key, description: env.description || "" }))
                .sort((a, b) => a.key.localeCompare(b.key)),
        },
    };
};
