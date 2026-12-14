type Params = {
    request_id: number;
    /**
     * Who asked, e.g. "Ada (bot 3)", for whom, where, and on which
     * computer: read by the app.
     */
    bot: string;
    user: string;
    place: string;
    computer?: string | null;
    title: string;
    request: string;
    reason: string;
};

/**
 * A worker's request as the super admin's message to the coordinator
 * carries it once approved: the app's facts in plain lines, and what the
 * worker wrote fenced, longer than any run of backticks in it, so its words
 * read as the request that was approved and nothing more.
 */
export default function coordinatorRequestBlock({ request_id, bot, user, place, computer, title, request, reason }: Params) {
    const written = [`Request: ${request.trim()}`, `Why: ${reason.trim()}`].join("\n\n");
    const longest_run = Math.max(0, ...(written.match(/`+/g) || []).map((run) => run.length));
    const fence = "`".repeat(Math.max(3, longest_run + 1));

    return [
        `Request #${request_id} to you, "${title.trim()}", from ${bot}, working for ${user} ${place}${computer ? `, about the computer ${computer}` : ""}.`,
        "",
        `What ${bot} wrote, exactly as I approved it:`,
        fence,
        written,
        fence,
    ].join("\n");
}
