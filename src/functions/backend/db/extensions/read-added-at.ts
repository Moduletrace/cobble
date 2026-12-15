type Params = {
    /**
     * A row read by `botExtensionsSql`, which adds `added_at`.
     */
    row: object;
};

/**
 * When an extension reached the bot, from its row's `added_at`; null
 * when nothing recorded it.
 */
export default function readAddedAt({ row }: Params): number | null {
    const value = Number((row as { added_at?: unknown }).added_at);

    return Number.isFinite(value) && value > 0 ? value : null;
}
