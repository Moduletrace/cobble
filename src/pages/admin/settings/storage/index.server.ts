import type { PagePropsType } from "@/src/types";
import type { BunextPageServerFn } from "@moduletrace/bunext/types";
import { SettingsDefaultPath } from "@/src/dict/settings-pages-dict";
import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabCrewWorkers from "@/src/functions/backend/db/bots/grab-crew-workers";
import grabDefaultS3BucketName from "@/src/functions/backend/db/s3-buckets/grab-default-s3-bucket-name";
import grabS3Buckets from "@/src/functions/backend/db/s3-buckets/grab-s3-buckets";
import grabUserWorkspaces from "@/src/functions/backend/db/workspaces/grab-user-workspaces";
import grabSettingsServerProps from "../(functions)/grab-settings-server-props";

/**
 * Super admins only: a bucket holds the install's backups and a key that
 * bills somebody's account. Everyone else lands on the general settings.
 */
export const server: BunextPageServerFn<PagePropsType> = async (params) => {
    const settings = await grabSettingsServerProps(params);

    if (!settings.props) return settings;

    const user = await grabSuperAdminUser({ req: params.req });

    if (!user?.id) {
        return { redirect: { destination: SettingsDefaultPath, permanent: false } };
    }

    const [s3_buckets, s3_default_bucket_name, workers, workspaces] = await Promise.all([
        grabS3Buckets(),
        grabDefaultS3BucketName(),
        grabCrewWorkers(),
        grabUserWorkspaces({ user_id: Number(user.id) }),
    ]);

    return {
        props: {
            ...settings.props,
            s3_buckets,
            s3_default_bucket_name,
            s3_bots: workers.map((bot) => ({ id: Number(bot.id), name: bot.name || `Bot ${bot.id}` })),
            workspaces,
        },
    };
};
