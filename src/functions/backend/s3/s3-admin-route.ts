import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { z } from "zod";
import userAuth from "@/src/functions/backend/auth/user-auth";
import assertS3Manager from "@/src/functions/backend/db/s3-buckets/assert-s3-manager";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";

type Params<Schema extends z.ZodType, Payload extends { [k: string]: any }> = {
    req: Request;
    body: unknown;
    method: "GET" | "POST";
    schema?: Schema;
    run: (params: { user_id: number; data: z.infer<Schema> }) => Promise<
        Omit<APIResponseObject<Payload>, "success"> | void
    >;
};

/**
 * What every S3 settings route shares: the method, a logged in super admin
 * (storage is theirs alone), a body checked by its schema and the error
 * answered as a safe message.
 */
export default async function s3AdminRoute<Schema extends z.ZodType, Payload extends { [k: string]: any } = Record<string, never>>({
    req,
    body,
    method,
    schema,
    run,
}: Params<Schema, Payload>): Promise<APIResponseObject<Payload>> {
    try {
        if (req.method != method) throw new AppError(`Method not allowed`);

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        if (method == "POST" && isReadOnlyUser({ user_types: user_types || [] })) {
            throw new AppError(`This user can only read records.`);
        }

        await assertS3Manager({ user_id: user.id });

        const data = (schema ? parseWithSchema({ schema, data: body }) : undefined) as z.infer<Schema>;
        const result = await run({ user_id: Number(user.id), data });

        return { success: true, ...(result || {}) } as APIResponseObject<Payload>;
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
