/**
 * The memory review's limits. Apart from `AppData`, which every page loads
 * whole: only the server reads these.
 */
export const MemoryReviewData = {
    /**
     * The memory review (`reviewConversationMemory`): how long a
     * conversation is quiet before what the user said in it is read for
     * something worth remembering, how much of each message that turn
     * reads, and what one review may change. A bot's message is only
     * context, so less of it is read than of the user's.
     */
    QuietMs: 10 * 60 * 1000,
    UserMessageChars: 4000,
    BotMessageChars: 1200,
    MaxEdits: 5,
    EditMaxChars: 600,
    QuoteMinChars: 12,
    /**
     * Only messages this recent are reviewed, so an update never sends an
     * install's whole history to its model; how many messages one review
     * reads and how many conversations one sweep does; and how long after
     * a conversation went quiet a review that keeps failing is retried.
     */
    MaxAgeMs: 24 * 60 * 60 * 1000,
    MaxMessages: 60,
    PerSweep: 10,
    RetryMs: 60 * 60 * 1000,
    TimeoutMs: 3 * 60 * 1000,
} as const;
