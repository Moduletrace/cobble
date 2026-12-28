/**
 * Limits on the kept context of model calls (`recordCallContext`). Apart
 * from `AppData`, which every page loads whole: only the server reads these.
 */
export const CallContextData = {
    /**
     * The most characters kept of one part. Tool answers are capped far
     * below this before they are sent.
     */
    PartMaxChars: 200_000,
    /**
     * How long a stored part is reused before it is looked up again and
     * marked as used: the prune spares parts used in the last day, so this
     * stays well below one.
     */
    PartReuseMs: 6 * 60 * 60 * 1000,
    /**
     * How long a part outlives the last context that could name it.
     */
    PartPruneMarginMs: 24 * 60 * 60 * 1000,
    /**
     * Parts remembered by this process, so a turn that resends a long
     * transcript only redacts and looks up what is new.
     */
    PartsRemembered: 20_000,
    /**
     * Rows per statement, below SQLite's limit on bound values.
     */
    PartsPerQuery: 500,
};
