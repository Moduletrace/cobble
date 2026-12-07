import AppError from "@/src/utils/app-error";
import grabCrewRole from "../access/grab-crew-role";

/**
 * Throws unless the user is the super admin: a container runs any image
 * on the host machine, so only they make, change, stop or delete one.
 */
export default async function assertContainerManager({ user_id }: { user_id: number | string }) {
    if ((await grabCrewRole({ user_id })) != "super_admin") {
        throw new AppError(`Only the super admin can manage containers.`);
    }
}
