import sharp from "sharp";
import { AppData } from "@/src/data/app-data";

type Params = {
    /**
     * The image a model is about to be sent: a `data:` URL, or an https
     * one (an attachment or a media link).
     */
    url: string;
    /**
     * Longest side it may keep, in pixels.
     */
    max_side?: number;
    /**
     * Bytes past which it is re-encoded as a JPEG, even when its sides are
     * within `max_side`: a photo saved as a PNG weighs several MB at any
     * size. No limit when left out.
     */
    max_bytes?: number;
};

const DataUrl = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i;

/**
 * The image a model is about to be sent, made no larger than `max_side` on
 * its longest side (`AppData.HarnessVisionImageMaxSide`, a vision read's,
 * by default) and turned upright by its EXIF, which re-encoding drops.
 *
 * Every read pays for the image's pixels: a screenshot of a 1920 wide
 * window is about three times the image tokens of a 1024 one, and two to
 * three times the wait, while the text a reading is for is still legible.
 * Images already within the caps, anything that isn't an inline image (an
 * https attachment is left to the provider's own fetching) and anything
 * sharp can't decode are returned exactly as given, so a call never fails
 * over this.
 */
export default async function shrinkImageForReading({
    url,
    max_side = AppData.HarnessVisionImageMaxSide,
    max_bytes = Infinity,
}: Params): Promise<string> {
    const match = DataUrl.exec(url);
    if (!match) return url;

    const [, declared = "", base64 = ""] = match;

    try {
        const source = Buffer.from(base64, "base64");
        const { width, height } = await sharp(source).metadata();

        if (!width || !height) return url;
        if (Math.max(width, height) <= max_side && source.byteLength <= max_bytes) return url;

        const resized = sharp(source, { animated: false }).rotate().resize({
            width: max_side,
            height: max_side,
            fit: "inside",
            withoutEnlargement: true,
        });
        const jpeg = async () =>
            dataUrl({
                type: "image/jpeg",
                data: await resized.clone().flatten({ background: "white" }).jpeg({ quality: 80 }).toBuffer(),
            });

        const type = declared.toLowerCase();
        if (type == "image/jpeg" || type == "image/jpg") return await jpeg();

        const kept =
            type == "image/webp"
                ? await resized.clone().webp({ quality: 80 }).toBuffer()
                : await resized.clone().png().toBuffer();

        return kept.byteLength > max_bytes ? await jpeg() : dataUrl({ type, data: kept });
    } catch {
        return url;
    }
}

function dataUrl({ type, data }: { type: string; data: Buffer }) {
    return `data:${type};base64,${data.toString("base64")}`;
}
