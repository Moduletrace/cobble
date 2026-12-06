/**
 * A provider's error field in words: Composio gives a string or an object
 * with a message, and an object read as text was "[object Object]".
 */
export default function composioReason({ error }: { error: unknown }): string {
    if (!error) return "it gave no reason";
    if (typeof error == "string") return error;

    const object = error as { message?: unknown; error?: unknown };

    if (typeof object.message == "string" && object.message) return object.message;
    if (typeof object.error == "string" && object.error) return object.error;

    try {
        return JSON.stringify(error).slice(0, 500);
    } catch {
        return "it gave no reason";
    }
}
