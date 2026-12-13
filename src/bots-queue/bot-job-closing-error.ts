/**
 * A reply whose answer went unsent for the mechanics of closing it
 * (`isClosingFailureNote`). Unlike `BotJobFatalError` the queue retries it,
 * and the retry is told why (`params.closing_failure`, `ClosingRetryNote`).
 */
export default class BotJobClosingError extends Error {
    /**
     * The note the loop told the model, which the next attempt reads.
     */
    readonly note: string;

    constructor({ message, note }: { message: string; note: string }) {
        super(message);
        this.name = "BotJobClosingError";
        this.note = note;
    }
}
