import AppError from "@/src/utils/app-error";
import grabCrewRole from "../access/grab-crew-role";

type Params = {
    user_id: number | string;
    /**
     * The service runs as the computer's main user (no bot, or the
     * coordinator): only a super admin manages it, since it has sudo.
     */
    main_user: boolean;
};

/**
 * Throws unless the user may make, change, stop or delete such a service:
 * a crew manager, and for one running as the main user the super admin.
 */
export default async function assertServiceManager({ user_id, main_user }: Params) {
    const role = await grabCrewRole({ user_id });

    if (role == "member") throw new AppError(`Only an admin can manage services.`);

    if (main_user && role != "super_admin") {
        throw new AppError(`Only the super admin can manage a service running as the computer's main user.`);
    }

    return role;
}
