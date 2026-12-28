import userAuth from "@/src/functions/backend/auth/user-auth";
import computerPhoneScreen from "@/src/functions/backend/computers/computer-phone-screen";
import grabComputerTarget from "@/src/functions/backend/db/computers/grab-computer-target";
import grabUserComputer from "@/src/functions/backend/db/computers/grab-user-computer";
import hasComputerJob from "@/src/functions/backend/db/computers/has-computer-job";
import { ComputerPhoneScreenRequestSchema } from "@/src/schemas/computer-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

export type ComputerPhoneScreenState = {
    /**
     * The screen is phone sized now.
     */
    fitted: boolean;
    /**
     * A bot's run is working on the computer, so it can't be.
     */
    busy: boolean;
};

/**
 * Lends a Docker computer's screen to a phone's view, for anyone who
 * reaches the computer (they already drive its browser there): `fit` with
 * the view's size, `fit: null` to give it back, neither to read it. Refused
 * while a bot's run works on the computer, since the screen is shared.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<ComputerPhoneScreenState>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") throw new AppError("Method not allowed");

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) return { success: false, msg: "Unauthorized", logoutUser: true };

        if (isReadOnlyUser({ user_types: user_types || [] })) throw new AppError("This user can only read records.");

        const { computer_id, fit } = parseWithSchema({ schema: ComputerPhoneScreenRequestSchema, data: body });
        const computer = await grabUserComputer({ computer_id, user_id: user.id });

        if (!computer?.id || computer.connection == "ssh") throw new AppError("Computer not found.");

        const target = await grabComputerTarget({ computer_id });

        if (!target?.ready || target.connection != "docker") throw new AppError("This computer isn't running.");

        const busy = await hasComputerJob({ computer_id });

        if (fit && busy) throw new AppError("A bot is working on this computer. Try again when it's done.");

        return { success: true, singleRes: { fitted: await computerPhoneScreen({ computer: target, fit }), busy } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error, fallback: "Couldn't change the computer's screen." }) };
    }
};
