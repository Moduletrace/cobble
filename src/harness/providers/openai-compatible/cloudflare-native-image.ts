import { AppData } from "@/src/data/app-data";
import HarnessError from "../../harness-error";
import type { HarnessCandidate, HarnessImageOutput } from "../../types";
import isCloudflareMultipartImageModel from "./cloudflare-multipart-image-model";
import providerRequest from "./provider-request";
import referenceBlob from "./reference-blob";

type Params = {
    candidate: HarnessCandidate;
    /**
     * `https://api.cloudflare.com/client/v4/accounts/<account>/ai`.
     */
    root: string;
    prompt: string;
    n?: number;
    size?: string;
    references?: string[];
    signal: AbortSignal;
};

const PixelSize = /^(\d+)\s*[x*]\s*(\d+)$/i;
const MaxImagesPerCall = 4;

/**
 * Models that refused `width`/`height` in this process
 * (`@cf/black-forest-labs/flux-1-schnell` answers "Additional or unevaluated
 * properties '/width, /height' at '/' not allowed"), so their next call
 * leaves the size out instead of spending a refusal on it again.
 */
const NoSizeModels = new Set<string>();

/**
 * Image generation on Cloudflare's Workers AI. Its OpenAI-compatible
 * `/ai/v1` has no images route (`7000 No route for that URI`), so the call
 * goes to the native `POST <account>/ai/run/<model>`, which differs by model:
 * the FLUX.2 models take a multipart form (references as `input_image_0`...),
 * the rest a JSON body; most answer `{ result: { image: <base64> } }`, some
 * (`@cf/leonardo/phoenix-1.0`) the image bytes themselves. Each call makes
 * one image, so `n` is that many calls.
 */
export default async function generateImageCloudflare({
    candidate,
    root,
    prompt,
    n,
    size,
    references = [],
    signal,
}: Params): Promise<{ images: HarnessImageOutput[] }> {
    const { provider, model } = candidate;
    const name = provider.name || "Cloudflare";
    const multipart = isCloudflareMultipartImageModel({ slug: model.slug });

    if (references.length && !multipart) {
        throw new HarnessError({
            message: `${name}: ${model.slug} takes no reference images on Workers AI. Pick a FLUX.2 model (@cf/black-forest-labs/flux-2-...) for image editing in Settings > Models.`,
            retryable: false,
            candidate_key: candidate.key,
        });
    }

    const count = Math.min(Math.max(Math.floor(n || 1), 1), MaxImagesPerCall);
    const images: HarnessImageOutput[] = [];

    for (let index = 0; index < count; index++) {
        images.push(
            await runImageModel({ candidate, root, prompt, size, references, multipart, signal }),
        );
    }

    return { images };
}

type RunParams = {
    candidate: HarnessCandidate;
    root: string;
    prompt: string;
    size?: string;
    references: string[];
    multipart: boolean;
    signal: AbortSignal;
};

/**
 * One `ai/run` call, retried once without the size when the model's schema
 * refuses `width`/`height`.
 */
async function runImageModel(params: RunParams): Promise<HarnessImageOutput> {
    const { candidate } = params;
    const pixels = NoSizeModels.has(candidate.model.slug) ? undefined : pixelSize(params);

    try {
        return await requestImage({ ...params, pixels });
    } catch (error: unknown) {
        if (!pixels || !refusedSize({ error })) throw error;

        NoSizeModels.add(candidate.model.slug);

        return await requestImage({ ...params, pixels: undefined });
    }
}

async function requestImage({
    candidate,
    root,
    prompt,
    references,
    multipart,
    signal,
    pixels,
}: RunParams & { pixels?: { width: number; height: number } }): Promise<HarnessImageOutput> {
    const { provider, model } = candidate;
    const path = `/run/${model.slug}`;

    const res = multipart
        ? await providerRequest({
              provider,
              base_url: root,
              path,
              form: await imageForm({ prompt, pixels, references, signal }),
              signal,
              candidate_key: candidate.key,
          })
        : await providerRequest({
              provider,
              base_url: root,
              path,
              json: { prompt, ...(pixels || {}) },
              signal,
              candidate_key: candidate.key,
          });

    return await readImage({ res, candidate });
}

/**
 * The FLUX.2 form: the prompt, the size and each reference as
 * `input_image_<n>` (a plain `image` field is ignored, not refused).
 */
async function imageForm({
    prompt,
    pixels,
    references,
    signal,
}: {
    prompt: string;
    pixels?: { width: number; height: number };
    references: string[];
    signal: AbortSignal;
}) {
    const form = new FormData();

    form.append("prompt", prompt);

    if (pixels) {
        form.append("width", String(pixels.width));
        form.append("height", String(pixels.height));
    }

    const kept = references.slice(0, AppData.ImageReferenceMaxCount);

    for (let index = 0; index < kept.length; index++) {
        const { blob, ext } = await referenceBlob({ url: kept[index]!, signal });

        form.append(`input_image_${index}`, blob, `reference-${index + 1}.${ext}`);
    }

    return form;
}

/**
 * The picture from either answer: the bytes themselves under an `image/*`
 * content type, or the JSON envelope's base64 `result.image`.
 */
async function readImage({
    res,
    candidate,
}: {
    res: Response;
    candidate: HarnessCandidate;
}): Promise<HarnessImageOutput> {
    const name = candidate.provider.name || "Cloudflare";
    const type = (res.headers.get("content-type") || "").split(";")[0]!.trim().toLowerCase();

    if (type.startsWith("image/")) {
        const data = new Uint8Array(await res.arrayBuffer());

        if (data.length > AppData.HarnessImageDownloadMaxBytes) {
            throw new HarnessError({
                message: `${name}: the image ${candidate.model.slug} sent is larger than the app keeps.`,
                retryable: false,
                candidate_key: candidate.key,
            });
        }

        if (data.length) return { data, media_type: type };
    } else {
        const json: any = await res.json().catch(() => null);
        const encoded =
            typeof json?.result?.image == "string"
                ? json.result.image
                : typeof json?.result == "string"
                  ? json.result
                  : "";

        if (encoded) {
            const data = Uint8Array.from(Buffer.from(encoded, "base64"));

            return { data, media_type: sniffImageType({ data }) };
        }
    }

    throw new HarnessError({
        message: `${name}: no image came back from ${candidate.model.slug}.`,
        retryable: true,
        candidate_key: candidate.key,
    });
}

function pixelSize({ size }: { size?: string }) {
    const pair = size?.trim().match(PixelSize);

    if (!pair) return undefined;

    const width = Number(pair[1]);
    const height = Number(pair[2]);

    return width > 0 && height > 0 ? { width, height } : undefined;
}

/**
 * Workers AI's schema refusal of the size fields, e.g. `5006 Bad input:
 * Additional or unevaluated properties '/width, /height' at '/' not allowed`.
 */
function refusedSize({ error }: { error: unknown }) {
    if (!(error instanceof HarnessError) || error.status != 400) return false;

    const refused = error.message.match(/unevaluated properties '([^']*)'/i)?.[1] || "";

    return /\/(width|height)\b/.test(refused);
}

/**
 * The image type from its first bytes: the base64 answer names none, and the
 * FLUX models send JPEG.
 */
function sniffImageType({ data }: { data: Uint8Array }) {
    if (data[0] == 0xff && data[1] == 0xd8) return "image/jpeg";
    if (data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4e && data[3] == 0x47) return "image/png";
    if (data[0] == 0x52 && data[1] == 0x49 && data[2] == 0x46 && data[3] == 0x46 && data[8] == 0x57)
        return "image/webp";

    return "image/png";
}
