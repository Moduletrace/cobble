import { grabBotAttachmentMaxBytes } from "@/src/functions/backend/db/app-settings/grab-bot-attachment-max-bytes";
import { attachmentBody, readAttachment } from "@/src/functions/backend/read-attachment";
import userAuth from "@/src/functions/backend/auth/user-auth";
import assertUserReachesTask from "@/src/functions/backend/db/tasks/assert-user-reaches-task";
import attachTaskFile from "@/src/functions/backend/db/tasks/attach-task-file";
import grabTask from "@/src/functions/backend/db/tasks/grab-task";
import uploadAndRecordMedia from "@/src/functions/backend/db/users/media/upload-and-record-media";
import { TaskFileRequestSchema, UploadTaskFileRequestSchema } from "@/src/schemas/task-schema";
import type { TaskDetail } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import { AppData } from "@/src/data/app-data";
import type { APIResponseObject, BunextAPIRouteHandler, BunextServerRouteConfig } from "@moduletrace/bunext/types";

/**
 * Older clients send base64 (~4/3 overhead), and bunext's 10 MB route
 * default would 413 it before this handler ever reads the app setting.
 * Sized for the setting's ceiling (`BotAttachmentMaxMbMax`).
 */
export const config: BunextServerRouteConfig = {
    max_request_body_mb: AppData.BotAttachmentMaxRequestBodyMb,
};

/**
 * Links a file to a task: one of the user's own uploads (`media_id`), or a
 * new multipart or legacy data URL upload, saved as a private `media` row with
 * the `task-media` paradigm. Returns the task with its files.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<TaskDetail>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        if (isReadOnlyUser({ user_types: user_types || [] })) {
            throw new AppError(`This user can only read records.`);
        }

        const data = await attachmentBody({ req, body });

        if (data.file || data.data_url) {
            const { task_id, kind } = parseWithSchema({
                schema: UploadTaskFileRequestSchema,
                data,
            });

            await assertUserReachesTask({ user_id: user.id, task_id });

            const { name, media_type, ext, bytes } = await readAttachment({ data, limit: await grabBotAttachmentMaxBytes() });

            const saved = await uploadAndRecordMedia({
                data: bytes,
                media_type,
                media_mime_type: ext,
                media_paradigms: ["task-media"],
                media: { title: name },
                user: { id: Number(user.id) },
            });

            if (!saved.singleRes?.id) {
                throw new AppError(`Couldn't save ${name}.`);
            }

            await attachTaskFile({
                task_id,
                media_id: saved.singleRes.id,
                user_id: user.id,
                kind: kind as never,
            });

            return { success: true, singleRes: await grabTask({ user_id: user.id, task_id }), msg: `File linked.` };
        }

        const { task_id, media_id, file_id, kind } = parseWithSchema({ schema: TaskFileRequestSchema, data });

        await assertUserReachesTask({ user_id: user.id, task_id });

        await attachTaskFile({
            task_id,
            media_id,
            file_id,
            user_id: user.id,
            kind: kind as never,
        });

        return { success: true, singleRes: await grabTask({ user_id: user.id, task_id }), msg: `File linked.` };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
