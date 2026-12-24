import fileRef from "@/src/utils/file-ref";
import type { JobFile } from "./grab-job-files";

type Params = {
    files: JobFile[];
};

/**
 * What a failure notice says about the files the run saved before it
 * failed. Their refs show as chips, and pictures under the message.
 */
export default function failedJobFilesText({ files }: Params) {
    if (!files.length) return "";

    return `Before that I saved ${files.length == 1 ? "this file" : "these files"}, which I may not have finished checking: ${files
        .map((file) => fileRef({ id: file.id }))
        .join(" ")}`;
}
