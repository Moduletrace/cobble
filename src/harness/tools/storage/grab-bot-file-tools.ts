import type { BUN_SQLITE_COBBLE_BOTS } from "@/db/types/db";
import grabRunScopes from "@/src/functions/backend/db/bot-files/grab-run-scopes";
import resolveHarnessCandidates from "@/src/harness/resolve/resolve-harness-candidates";
import type { StorageScope } from "@/src/utils/storage-access";
import type { HarnessTool } from "../../types";
import grabS3Tools from "../s3/grab-s3-tools";
import transformImageTool from "./transform-image-tool";
import generateImageTool from "./generate-image-tool";
import generateVideoTool from "./generate-video-tool";
import grabStorageTools from "./grab-storage-tools";
import makePdfTool from "./make-pdf-tool";
import readImageTool from "./read-image-tool";
import readVideoTool from "./read-video-tool";
import speakTextTool from "./speak-text-tool";
import storageToolContext from "./storage-tool-context";
import transcribeAudioTool from "./transcribe-audio-tool";

type Params = {
    bot: Pick<BUN_SQLITE_COBBLE_BOTS, "id" | "kind">;
    user_id: number | string;
    workspace_id?: number | string | null;
    session_id?: number | string;
    /**
     * The files the run reaches, when the caller already read them
     * (`grabRunScopes`); read here otherwise.
     */
    scopes?: StorageScope[];
    /**
     * Called for a file the bot wrote with "attach" set, so the reply
     * carries it.
     */
    onAttach?: (params: { media_id: number; name: string }) => void;
};

/**
 * The tools a bot uses to keep and search files (`src/harness/tools/
 * storage/`): listing, reading, writing, moving, deleting and searching
 * its own directory and, in a workspace or as the coordinator, the shared
 * ones, plus making images and PDFs into them and editing images. Every run gets them, so a
 * chat reply, a task and a scheduled run all work with the same files.
 * Making videos (`generate_video`) comes only while a video model is set
 * up for the bot there (`canMakeVideos`): no model is free, so most
 * installs have none, and the tool would only fail. Speaking text
 * (`speak_text`) comes only while a speech model is set up for the same
 * reason. Reading media (`read_image`, `read_video`, `transcribe_audio`)
 * always comes: the text model or a fallback reading model does the work.
 * The S3 tools (`s3_*`) come only while the run reaches a bucket
 * (Settings > Storage).
 */
export default async function grabBotFileTools({
    bot,
    user_id,
    workspace_id,
    session_id,
    scopes,
    onAttach,
}: Params): Promise<HarnessTool[]> {
    const context = storageToolContext({
        bot,
        user_id,
        workspace_id,
        session_id,
        scopes: scopes || (await grabRunScopes({ bot, user_id, workspace_id })),
        onAttach,
    });

    const videos = await canMakeVideos({ bot_id: bot.id, workspace_id });
    const speech = await canSpeak({ bot_id: bot.id, workspace_id });

    return [
        ...grabStorageTools(context),
        generateImageTool(context),
        ...(videos ? [generateVideoTool(context)] : []),
        ...(speech ? [speakTextTool(context)] : []),
        transformImageTool(context),
        makePdfTool(context),
        readImageTool(context),
        readVideoTool(context),
        transcribeAudioTool(context),
        ...(await grabS3Tools({ bot, user_id, workspace_id, scopes: context.scopes })),
    ];
}

/**
 * Whether video generation or video editing is on and has a model for the
 * bot there.
 */
async function canMakeVideos({
    bot_id,
    workspace_id,
}: {
    bot_id?: number | string;
    workspace_id?: number | string | null;
}) {
    for (const harness of ["video", "video_edit"] as const) {
        const candidates = await resolveHarnessCandidates({ harness, bot_id, workspace_id }).catch(
            () => [],
        );

        if (candidates.length) return true;
    }

    return false;
}

/**
 * Whether speech is on and has a model for the bot there. A speech model
 * is never an automatic pick, so speech is off until one is picked.
 */
async function canSpeak({
    bot_id,
    workspace_id,
}: {
    bot_id?: number | string;
    workspace_id?: number | string | null;
}) {
    const candidates = await resolveHarnessCandidates({ harness: "speech", bot_id, workspace_id }).catch(
        () => [],
    );

    return candidates.length > 0;
}
