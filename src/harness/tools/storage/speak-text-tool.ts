import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import recordBotFile from "@/src/functions/backend/db/bot-files/record-bot-file";
import speakText from "@/src/harness/audio/speak-text";
import describeHarnessFailure from "@/src/harness/describe-harness-failure";
import type { HarnessTool } from "../../types";
import {
    describeScope,
    fileRef,
    findNamedScope,
    formatBytes,
    type StorageToolContext,
} from "./storage-tool-context";

type Args = {
    text: string;
    path?: string;
    attach?: boolean;
    scope?: string;
};

/**
 * Reads text aloud with the speech harness and saves the audio in the
 * bot's files, like `generate_image` saves a picture. The voice is the
 * speech setting's, whatever bot or workspace picked one. The text is
 * plain prose: at most `AppData.SpeechMaxChars`, and refused rather than
 * cut, since a saved file that stops mid-sentence looks finished. This
 * writes a file, so it is not repeatable: every call makes a new one.
 */
export default function speakTextTool(context: StorageToolContext): HarnessTool<Args> {
    const own = context.scopes[0];

    return {
        name: "speak_text",
        description: `Read text aloud and save the audio in your files, so the user can play it. Pass the words in "text" (at most ${AppData.SpeechMaxChars} characters; a longer piece is refused, so split it into parts). The voice is the one picked in the speech setting. "path" names the file (audio/<name>.mp3 by default); "attach" sends it with this reply. This is for text the user asked to hear, not for your own answers.`,
        schema: z.object({
            text: z.string().min(1).max(AppData.SpeechMaxChars),
            path: z
                .string()
                .max(AppData.BotFilePathMaxChars)
                .optional()
                .describe(`Where to save it, e.g. "audio/intro.mp3"; one is named for you otherwise`),
            attach: z.boolean().optional().describe(`Send it to the user with this reply`),
            scope: z.string().optional().describe(`"bot:<id>" or "workspace:<id>"`),
        }),
        run: async ({ args, signal }) => {
            const named = args.scope
                ? findNamedScope({ scopes: context.scopes, name: args.scope })
                : own;

            if (!named) {
                return `You can't save there. Your directories: ${context.scopes
                    .map((s) => `${s.scope}:${s.owner_id}`)
                    .join(", ")}.`;
            }

            const text = args.text.trim();

            if (!text) {
                return `There's no text to read aloud.`;
            }

            const audio = await speakText({
                text,
                signal,
                bot_id: context.bot_id,
                workspace_id: context.workspace_id,
            }).catch((error: unknown) => {
                throw new Error(`Speech isn't working: ${describeHarnessFailure({ error })}`);
            });

            const data = new Uint8Array(await new Response(audio.stream).arrayBuffer());
            const ext = audioExt({ media_type: audio.media_type });

            if (!data.byteLength) {
                return `The speech model answered but sent no audio. Try again.`;
            }
            const path = args.path
                ? withExtension({ path: args.path, ext })
                : `audio/spoken-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`;

            const file = await recordBotFile({
                bot_id: context.bot_id,
                scope: named.scope,
                owner_id: named.owner_id,
                path,
                data,
                purpose: "audio",
                source: "tool",
                media_type: "audio",
                mime_type: audio.media_type,
                user_id: context.user_id,
            });

            if (args.attach && file.media_id) {
                context.onAttach?.({ media_id: Number(file.media_id), name: file.name || "" });
            }

            return `Saved ${file.path} (${formatBytes({ bytes: data.byteLength })}) in ${describeScope(named)}. ${fileRef({ file_id: file.id! })}${
                args.attach ? "" : "\n\nIt isn't attached to this reply; the user sees it in your files."
            }`;
        },
    };
}

function audioExt({ media_type }: { media_type: string }) {
    const type = (media_type || "").toLowerCase();
    if (type.includes("mpeg")) return "mp3";
    if (type.includes("x-wav") || type.includes("wav")) return "wav";
    if (type.includes("ogg")) return "ogg";
    if (type.includes("mp4")) return "m4a";
    if (type.includes("aac")) return "aac";
    if (type.includes("opus")) return "opus";
    if (type.includes("flac")) return "flac";
    return "mp3";
}

function stripExtension({ path }: { path: string }) {
    return path.replace(/\.[a-zA-Z0-9]{1,5}$/, "");
}

/**
 * The path with the extension the bytes are, so an "intro.wav" saved as
 * MP3 isn't served as a WAV.
 */
function withExtension({ path, ext }: { path: string; ext: string }) {
    const current = path.match(/\.([a-zA-Z0-9]{1,5})$/)?.[1]?.toLowerCase();

    if (current == ext || (ext == "mp3" && current == "mpeg")) return path;

    return `${stripExtension({ path })}.${ext}`;
}
