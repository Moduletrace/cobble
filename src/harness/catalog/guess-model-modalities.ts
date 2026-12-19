import type { HarnessModelInfo } from "../types";

type Params = {
    slug: string;
};

type Guess = Pick<
    HarnessModelInfo,
    "input_modalities" | "output_modalities" | "supports_tools"
>;

const Transcription = /whisper|transcri|(?:^|[-_/])(stt|asr)(?=$|[-_:.])|scribe/i;
const Speech = /(?:^|[-_/])tts(?=$|[-_:.])|speech|voice/i;
/**
 * Image models, including families whose video siblings are classified
 * first (`grok-imagine-image` beside `grok-imagine-video`, `wan2.7-image`
 * beside `wan3.0-video`).
 */
const ImageOut = /gemini[^\/]*-image\b|kling-image|dall-e|gpt-image|imagen|flux|stable-diffusion|sdxl|image-gen|qwen-image|grok-imagine-image|(?:^|[-_/])wan-?v?[\d.]*-image|kontext|seedream|image-edit/i;
/**
 * Video models. Checked before images: some share a family name
 * (`grok-imagine-video`, `flux-video-edit`). A Wan image model
 * (`wan2.7-image`) is left for the image check; a version number alone
 * is not enough, since that is how those image ids are spelled.
 */
const VideoOut = /(?:^|[-_\/:])(?:sora|veo|kling(?!-image)|seedance|hailuo|happy(?:wan|horse|oyster)|pixverse|vidu|wan(?!-?v?[\d.-]*image)|aleph(?!-alpha)|t2v|i2v|r2v|v2v|kf2v|it2v)(?=$|[-_:.\d])|video|runway/i;
/**
 * Video models that take a video to change.
 */
const VideoIn = /video-?edit|aleph|seedance-?2|happywan|wan-?v?3|(?:^|[-_/])v2v(?=$|[-_:.])/i;
const Embedding = /embed/i;
/**
 * Chat families that read images.
 */
const ImageIn =
    /vision|(?:^|[-_/])vl(?=$|[-_:.])|gpt-4o|gpt-4\.1|gpt-[5-9]|claude|gemini|llava|pixtral|gemma-?[34]|grok-[2-9]|llama-?4|mistral-(small|medium)/i;
/**
 * Chat families that also take video: checked against OpenRouter's
 * catalog, where every model below declares video input (the custom
 * providers kept only text/image for these, so they never showed in
 * the Video reading picker). Guessing video for a model whose
 * provider rejects the shape is safe: generateText defers that video
 * to the reading cascade instead of failing the reply.
 */
const VideoInChat =
    /gemini|grok-[4-9]|(?:^|[-_/])vl(?=$|[-_:.])|omni|muse|gemma-4|qwen[34](?:\.[\d]|-\d|$)|qwen4-|kimi-k3|glm-4\.6v|glm-5|mimo-v2/i;

/**
 * What a model takes and makes, guessed from its id, for providers whose
 * model list only has ids. Anything that isn't plainly a speech, video,
 * image or embedding model is taken for a chat model that can call tools.
 */
export default function guessModelModalities({ slug }: Params): Guess {
    if (Transcription.test(slug)) {
        return {
            input_modalities: ["audio"],
            output_modalities: ["transcription"],
            supports_tools: false,
        };
    }

    if (Speech.test(slug)) {
        return {
            input_modalities: ["text"],
            output_modalities: ["speech"],
            supports_tools: false,
        };
    }

    if (/video[-_]detector/i.test(slug)) {
        return {
            input_modalities: ["video"],
            output_modalities: ["classification"],
            supports_tools: false,
        };
    }

    if (VideoOut.test(slug)) {
        const text_only = /(?:^|[-_/])t2v(?=$|[-_:.])/i.test(slug);
        return {
            input_modalities: text_only ? ["text"] : VideoIn.test(slug) ? ["text", "image", "video"] : ["text", "image"],
            output_modalities: ["video"],
            supports_tools: false,
        };
    }

    if (ImageOut.test(slug)) {
        return {
            input_modalities: ["text", "image"],
            output_modalities: ["image"],
            supports_tools: false,
        };
    }

    if (Embedding.test(slug)) {
        return {
            input_modalities: ["text"],
            output_modalities: ["embeddings"],
            supports_tools: false,
        };
    }

    return {
        input_modalities: VideoInChat.test(slug)
            ? ["text", "image", "video"]
            : ImageIn.test(slug)
              ? ["text", "image"]
              : ["text"],
        output_modalities: ["text"],
        supports_tools: true,
    };
}
