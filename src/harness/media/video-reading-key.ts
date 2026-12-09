import { createHash } from "node:crypto";

/**
 * Where a run's media cache keeps a video's reading: a SHA-256 of the
 * video's URL, for the same reason as the image key - the cache is
 * process-wide and shared across users, so two videos must never land
 * on one key (L8). It is keyed by what the video is, not by which model
 * read it; a reading made by one serves another, which is the cache's
 * point.
 */
export default function videoReadingKey({ url }: { url: string }) {
    return `video:${createHash("sha256").update(url).digest("hex")}`;
}
