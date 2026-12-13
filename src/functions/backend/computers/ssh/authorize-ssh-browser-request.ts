import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserComputer from "@/src/functions/backend/db/computers/grab-user-computer";
import { ComputerIdRequestSchema } from "@/src/schemas/computer-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isPassThroughUser from "@/src/utils/rbac/is-pass-through-user";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";

type Params = {
    req: Request;
    body: unknown;
};

/**
 * The checks every SSH browser route makes: a POST from a signed-in super
 * admin (the browser is installed and run on a server the install signs
 * in to with its own key) naming an SSH computer. Returns null when the
 * session is gone, so the route logs the user out.
 */
export default async function authorizeSshBrowserRequest({ req, body }: Params) {
    if (req.method != "POST") throw new AppError("Method not allowed");

    const { user, user_types } = await userAuth({ req });

    if (!user?.logged_in_status || !user.id) return null;

    if (isReadOnlyUser({ user_types: user_types || [] })) {
        throw new AppError("This user can only read records.");
    }

    if (!isPassThroughUser({ user_types })) {
        throw new AppError("Only a super admin can set up a server's browser.");
    }

    const { computer_id } = parseWithSchema({ schema: ComputerIdRequestSchema, data: body });
    const computer = await grabUserComputer({ computer_id, user_id: user.id });

    if (!computer?.id) throw new AppError("Computer not found.");

    if (computer.connection != "ssh") {
        throw new AppError("A Docker computer has its browser already. This is for SSH servers.");
    }

    return { user_id: Number(user.id), computer_id: Number(computer.id), computer };
}
