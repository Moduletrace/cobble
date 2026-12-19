import { UploadBotAttachmentRequestSchema } from "@/src/schemas/bot-schema";
import AppError from "@/src/utils/app-error";
import attachmentFileKind from "@/src/utils/attachment-file-kind";
import bufferFromBase64 from "@/src/utils/buffer-from-base-64";
import parseWithSchema from "@/src/utils/parse-with-schema";

type AttachmentBody = Record<string, unknown>;

/** Keep older JSON uploads and task links working alongside multipart uploads. */
export async function attachmentBody({ req, body }: { req: Request; body: unknown }): Promise<AttachmentBody> {
    if (!req.headers.get("content-type")?.startsWith("multipart/form-data")) {
        return (body || {}) as AttachmentBody;
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("Choose a file.");

    return { file, name: file.name, task_id: Number(form.get("task_id")), kind: form.get("kind") ?? undefined };
}

const FileNameSchema = UploadBotAttachmentRequestSchema.pick({ name: true });

export async function readAttachment({ data, limit }: { data: AttachmentBody; limit: number }) {
    const { name } = parseWithSchema({ schema: FileNameSchema, data });
    let source: File | Buffer;
    let mime: string;

    if (data.file instanceof File) {
        source = data.file;
        mime = source.type;
    } else {
        const { data_url } = parseWithSchema({ schema: UploadBotAttachmentRequestSchema, data });
        mime = data_url.match(/^data:([^;,]*)/)?.[1] || "";
        source = (await bufferFromBase64(data_url)).buffer;
    }

    const size = source instanceof File ? source.size : source.length;
    if (!size) throw new AppError(`${name} is empty.`);
    if (size > limit) {
        throw new AppError(`${name} is too big. Files can be up to ${Math.round(limit / 1024 / 1024)} MB.`);
    }

    const bytes = source instanceof File ? await source.arrayBuffer() : source;
    return { name, ...attachmentFileKind({ mime, name }), bytes };
}
