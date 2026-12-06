/**
 * What the audio formats the browser records are called as MIME types.
 * Safari's `audio/mp4` recording arrives here as `m4a`, which no browser
 * spells as a MIME type.
 */
const AudioMimeTypes: Record<string, string> = {
    m4a: "audio/mp4",
    mp4: "audio/mp4",
    mp3: "audio/mpeg",
    ogg: "audio/ogg",
    opus: "audio/ogg",
};

/**
 * The MIME type of a recording's format, for a provider that takes the
 * audio inline (a data URL or base64 with its media type).
 */
export default function audioMimeType({ format }: { format: string }) {
    const key = format.toLowerCase();

    return AudioMimeTypes[key] || `audio/${key}`;
}
