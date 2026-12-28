/**
 * Limits of bots' background processes (`bot_processes`), read only by the
 * server.
 */
export const BotProcessData = {
    /**
     * How often the watcher looks for processes to check, and how often it
     * reaches one on an SSH server, where every look is a connection.
     */
    PollMs: 10 * 1000,
    SshCheckMs: 60 * 1000,
    CheckTimeoutMs: 30 * 1000,
    /**
     * How many a bot may have running for one user.
     */
    MaxRunning: 5,
    TitleMaxChars: 80,
    /**
     * Sent to the computer inside one shell argument, base64 encoded, which
     * Linux holds to 128 KB.
     */
    CommandMaxChars: 20_000,
    /**
     * How long the start waits to see a command that fails at once, so the
     * bot hears of it from the call itself.
     */
    StartWaitSeconds: 3,
    /**
     * A row whose start never finished (the app restarted under it) is
     * checked like any other after this.
     */
    StartGraceMs: 5 * 60 * 1000,
    /**
     * How long a stopped one gets after SIGTERM.
     */
    StopSeconds: 10,
    /**
     * A log past the first is cut to its last half while the process runs.
     */
    LogMaxBytes: 50 * 1024 * 1024,
    /**
     * How much of the end of its output is kept, put in the report, and read
     * back at most.
     */
    OutputChars: 8000,
    ReportOutputChars: 2500,
    OutputMaxChars: 20_000,
    /**
     * A computer that can't be reached this long is taken for gone.
     */
    UnreachableMs: 24 * 60 * 60 * 1000,
    /**
     * A report that couldn't be delivered is tried again for this long.
     */
    ReportRetryMs: 5 * 60 * 1000,
    /**
     * Ended ones, and their folders on the computer, are kept this many days.
     */
    KeepDays: 14,
    /**
     * Ended ones the conversation's list still shows.
     */
    RecentMs: 24 * 60 * 60 * 1000,
    RecentCount: 5,
};
