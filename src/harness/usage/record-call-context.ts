import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_HARNESS_CALL_CONTEXTS, BunSQLiteTables } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import { CallContextData } from "@/src/data/call-context-data";
import grabReachableEnvs from "@/src/functions/backend/db/envs/grab-reachable-envs";
import redactSecrets from "@/src/utils/redact-secrets";
import capTraceText from "../trace/cap-trace-text";
import callContextParts, { type CallContextPartInput, type HarnessCallContext } from "./call-context-parts";
import type { HarnessUsageScope } from "./types";

type Params = {
    token_usage_id: number;
    scope: HarnessUsageScope;
    context: HarnessCallContext;
};

/**
 * Parts this process stored, by session and the hash of what was sent
 * before redaction (kept in memory only), with when each was last marked
 * as used.
 */
const remembered = new Map<string, { id: number; at: number }>();

/**
 * Keeps what one model call was sent, for the Context tab of its modal.
 * Every turn resends the whole transcript, so a message or tool definition
 * is stored once per session and a call only lists the ids it sent.
 *
 * Only a call a message can show is kept: one in a session, for a job or a
 * message, and within the calls a message's details list. Throws on a
 * failed write; `recordHarnessUsage` logs it.
 */
export default async function recordCallContext({ token_usage_id, scope, context }: Params) {
    const session_id = Number(scope.session_id) || null;
    const job_id = Number(scope.job_id) || null;

    if (!session_id || (!job_id && !Number(scope.message_id))) return;

    if (job_id) {
        const kept = await BunSQLite.sql<{ total: number }>({
            sql: `SELECT COUNT(*) AS total FROM harness_call_contexts WHERE job_id = ?`,
            values: [job_id],
        });

        if (Number(kept.payload?.[0]?.total) >= AppData.MessageDetailsMaxCalls) return;
    }

    const ids = await storeParts({ parts: callContextParts(context), session_id, scope });

    const res = await BunSQLite.insert<BUN_SQLITE_COBBLE_HARNESS_CALL_CONTEXTS, (typeof BunSQLiteTables)[number]>({
        table: "harness_call_contexts",
        data: [{ token_usage_id, session_id, job_id: job_id ?? undefined, parts: JSON.stringify(ids) }],
    });

    if (!res.success) throw new Error(res.msg || `The call's context wasn't saved.`);
}

async function storeParts({
    parts,
    session_id,
    scope,
}: {
    parts: CallContextPartInput[];
    session_id: number;
    scope: HarnessUsageScope;
}) {
    const now = Date.now();
    const keys = parts.map((part) => `${session_id}:${hashPart({ part })}`);
    const fresh = new Map<string, CallContextPartInput>();

    parts.forEach((part, index) => {
        const known = remembered.get(keys[index]!);

        if (!known || now - known.at > CallContextData.PartReuseMs) fresh.set(keys[index]!, part);
    });

    if (fresh.size) {
        const secrets = await grabSecrets({ scope });
        const entries = [...fresh].map(([key, part]) => {
            const safe = safePart({ part, secrets });

            return { key, part: safe, hash: hashPart({ part: safe }) };
        });

        for (let at = 0; at < entries.length; at += CallContextData.PartsPerQuery) {
            const chunk = entries.slice(at, at + CallContextData.PartsPerQuery);
            const stored = await storeChunk({ chunk, session_id, now });

            for (const { key, hash } of chunk) {
                const id = stored.get(hash);

                if (!id) throw new Error(`A part of the call's context wasn't saved.`);

                remembered.delete(key);
                remembered.set(key, { id, at: now });
            }
        }
    }

    const ids = keys.map((key) => remembered.get(key)!.id);

    for (const key of remembered.keys()) {
        if (remembered.size <= CallContextData.PartsRemembered) break;
        remembered.delete(key);
    }

    return ids;
}

/**
 * The ids of one chunk's parts by hash: the ones already there are marked
 * as used, the rest inserted.
 */
async function storeChunk({
    chunk,
    session_id,
    now,
}: {
    chunk: { part: CallContextPartInput; hash: string }[];
    session_id: number;
    now: number;
}) {
    const by_hash = new Map(chunk.map(({ hash, part }) => [hash, part]));
    const hashes = [...by_hash.keys()];

    const found = await BunSQLite.sql<{ id: number; hash: string }>({
        sql: `UPDATE harness_call_context_parts SET used_at = ?
              WHERE session_id = ? AND hash IN (${hashes.map(() => "?").join(", ")})
              RETURNING id, hash`,
        values: [now, session_id, ...hashes],
    });
    const ids = new Map((found.payload || []).map((row) => [row.hash, Number(row.id)]));
    const missing = hashes.filter((hash) => !ids.has(hash));

    if (!missing.length) return ids;

    const inserted = await BunSQLite.sql<{ id: number; hash: string }>({
        sql: `INSERT INTO harness_call_context_parts (created_at, updated_at, session_id, hash, role, name, text, data, used_at)
              VALUES ${missing.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}
              RETURNING id, hash`,
        values: missing.flatMap((hash) => {
            const part = by_hash.get(hash)!;

            return [now, now, session_id, hash, part.role, part.name, part.text, part.data, now] as (string | number)[];
        }),
    });

    for (const row of inserted.payload || []) ids.set(row.hash, Number(row.id));

    return ids;
}

/**
 * Every secret the run reaches, read when there is something new to store,
 * so one captured mid-run is cut out too.
 */
async function grabSecrets({ scope }: { scope: HarnessUsageScope }) {
    if (!scope.user_id || !scope.bot_id) return [];

    const envs = await grabReachableEnvs({
        bot_id: scope.bot_id,
        user_id: scope.user_id,
        workspace_id: scope.workspace_id,
        computer_id: scope.computer_id,
    });

    return [...envs.on_computer, ...envs.tools_only].map(({ key, value }) => ({ key, value }));
}

function safePart({
    part,
    secrets,
}: {
    part: CallContextPartInput;
    secrets: { key: string; value: string }[];
}): CallContextPartInput {
    const safe = (text: string | null) => (text ? redactSecrets({ text, secrets }) : text);

    return {
        ...part,
        text: capTraceText({ text: safe(part.text), max: CallContextData.PartMaxChars }),
        data: safe(part.data),
    };
}

function hashPart({ part }: { part: CallContextPartInput }) {
    return new Bun.CryptoHasher("sha256")
        .update(JSON.stringify([part.role, part.name, part.text, part.data]))
        .digest("hex");
}
