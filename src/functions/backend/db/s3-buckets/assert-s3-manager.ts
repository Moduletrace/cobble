import AppError from "@/src/utils/app-error";
import grabCrewRole from "../access/grab-crew-role";

type Params = {
    user_id: number | string;
};

/**
 * Throws unless the user is a super admin: a bucket holds the install's
 * backups and a key that bills the account behind it.
 */
export default async function assertS3Manager({ user_id }: Params) {
    if ((await grabCrewRole({ user_id })) != "super_admin") {
        throw new AppError("Only a super admin can add or change S3 storage.");
    }
}
