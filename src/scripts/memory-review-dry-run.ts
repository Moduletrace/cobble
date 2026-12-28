import BunSQLite from "@moduletrace/bun-sqlite";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import isUserWord from "@/src/bots-queue/memory-review/is-user-word";
import reviewConversationMemory from "@/src/bots-queue/memory-review/review-conversation-memory";
import splitQuietWindows from "@/src/bots-queue/memory-review/split-quiet-windows";
import type { MemoryReviewMessage } from "@/src/bots-queue/memory-review/types";
import grabCrewRole from "@/src/functions/backend/db/access/grab-crew-role";
import grabBotSavedText from "@/src/functions/backend/db/bots/grab-bot-saved-text";

/**
 * Runs the memory review over past conversations and writes what it would
 * have saved to `.tmp/memory-review-dry-run.md`, changing no memory: a way to
 * judge the prompt before anything acts on it.
 *
 * Each conversation is cut where it went quiet, as the real review would
 * read it, and edits build on each other per bot, user and workspace. It
 * starts from today's memories, so a suggestion is something still missing
 * now, and an old message can "correct" a newer memory. Bots are reviewed
 * side by side (`Concurrency`), one bot's windows in order.
 *
 * `bun src/scripts/memory-review-dry-run.ts [windows, newest first; default 40]`
 */
type Session = { id: number; user_id: number; bot_id: number; workspace_id: number | null; title: string | null; bot_name: string };

const Concurrency = 6;

async function dryRun() {
    const limit = Number(process.argv[2] || 40);

    if (!Number.isInteger(limit) || limit < 1) throw new Error("The number of windows must be a whole number above 0.");

    const sessions =
        (
            await BunSQLite.sql<Session>({
                sql: `SELECT s.id, s.user_id, s.bot_id, s.workspace_id, s.title, b.name AS bot_name
                    FROM bot_sessions s JOIN bots b ON b.id = s.bot_id
                    WHERE s.user_id IS NOT NULL AND s.hook_id IS NULL AND s.routine_id IS NULL AND s.ask_id IS NULL`,
            })
        ).payload || [];

    const windows: { session: Session; messages: MemoryReviewMessage[] }[] = [];

    for (const session of sessions) {
        const messages =
            (
                await BunSQLite.sql<MemoryReviewMessage>({
                    sql: `SELECT id, created_at, author, text, plan_mode, from_ask_id, from_install_request_id,
                            from_coordinator_request_id, from_process_id, carried_from_session_id
                        FROM bot_messages WHERE session_id = ? ORDER BY id ASC`,
                    values: [session.id],
                })
            ).payload || [];

        for (const window of splitQuietWindows({ messages })) {
            if (window.some((message) => isUserWord({ message }))) windows.push({ session, messages: window });
        }
    }

    windows.sort((a, b) => Number(a.messages[0]!.id) - Number(b.messages[0]!.id));

    const picked = windows.slice(-limit);
    const user_memories = new Map<string, string>();
    const workspace_memories = new Map<string, string>();
    const core_memories = new Map<number, string>();
    const sections: (string | undefined)[] = [];
    const started = Date.now();
    let done = 0;
    const count = { accepted: 0, refused: 0, nothing: 0, unread: 0, failed: 0 };

    console.log(`${windows.length} windows with something the user wrote; reviewing the newest ${picked.length}.`);

    async function review(index: number) {
        const { session, messages } = picked[index]!;
        const { user_id, bot_id, workspace_id } = session;
        const user_key = `${bot_id}:${user_id}`;
        const workspace_key = `${bot_id}:${workspace_id}`;

        if (!user_memories.has(user_key)) {
            user_memories.set(user_key, await grabBotSavedText({ kind: "user_memory", bot_id, user_id }));
        }

        if (workspace_id && !workspace_memories.has(workspace_key)) {
            workspace_memories.set(workspace_key, await grabBotSavedText({ kind: "workspace_memory", bot_id, workspace_id }));
        }

        if (!core_memories.has(bot_id)) {
            core_memories.set(bot_id, await grabBotSavedText({ kind: "core_memory", bot_id }));
        }

        const heading = `## ${session.bot_name}: ${session.title || "Untitled"} (session ${session.id}, messages ${messages[0]!.id}-${messages[messages.length - 1]!.id})`;

        try {
            const result = await reviewConversationMemory({
                messages,
                memories: {
                    core: core_memories.get(bot_id) || "",
                    can_write_core: (await grabCrewRole({ user_id })) != "member",
                    user: user_memories.get(user_key) || "",
                    workspace: workspace_id ? workspace_memories.get(workspace_key) || "" : null,
                },
                bot_id,
                workspace_id,
                signal: AbortSignal.timeout(3 * 60 * 1000),
            });

            user_memories.set(user_key, result.memories.user);
            core_memories.set(bot_id, result.memories.core);
            if (workspace_id) workspace_memories.set(workspace_key, result.memories.workspace || "");

            count.accepted += result.accepted.length;
            count.refused += result.refused.length;
            if (result.unread) count.unread++;
            else if (!result.accepted.length && !result.refused.length) count.nothing++;

            const lines = [
                ...result.accepted.map((edit) =>
                    [
                        `- **${edit.action}** (${edit.scope}): ${edit.text}`,
                        edit.action == "replace" ? `  - was: ${edit.old}` : null,
                        `  - quote: "${edit.quote}"`,
                    ]
                        .filter(Boolean)
                        .join("\n"),
                ),
                ...result.refused.map(({ edit, problem }) => `- refused, ${problem}: ${edit.text}\n  - quote: "${edit.quote}"`),
                ...(result.unread ? [`- unreadable answer: ${result.unread.slice(0, 500)}`] : []),
            ];

            if (lines.length) sections[index] = `${heading}\n\n${lines.join("\n")}`;
        } catch (error) {
            count.failed++;
            sections[index] = `${heading}\n\n- failed: ${error instanceof Error ? error.message : String(error)}`;
        }

        done++;
        console.log(`${done}/${picked.length} ${Math.round((Date.now() - started) / 1000)}s ${JSON.stringify(count)}`);
    }

    /**
     * One queue per bot, the longest first, since the longest decides how
     * long the whole run takes.
     */
    const queues = [...Map.groupBy(picked.keys(), (index) => picked[index]!.session.bot_id).values()].sort(
        (a, b) => b.length - a.length,
    );

    await Promise.all(
        Array.from({ length: Concurrency }, async () => {
            for (let queue = queues.shift(); queue; queue = queues.shift()) {
                for (const index of queue) await review(index);
            }
        }),
    );

    const file = path.resolve(".tmp/memory-review-dry-run.md");

    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
        file,
        [
            `# Memory review dry run`,
            `${picked.length} of ${windows.length} windows: ${count.accepted} edits it would save, ${count.refused} refused by the app, ${count.nothing} windows with nothing to keep, ${count.unread} unreadable, ${count.failed} failed. No memory was changed.`,
            ...sections.filter(Boolean),
        ].join("\n\n") + "\n",
    );
    console.log(`Report: ${file}`);
}

await dryRun();
process.exit(0);
