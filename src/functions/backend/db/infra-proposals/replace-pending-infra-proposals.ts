import BunSQLite from "@moduletrace/bun-sqlite";
import type { InfraProposalKind } from "@/src/dict/infra-proposal-dict";

type Params = {
    proposal_id: number | string;
    kind: InfraProposalKind;
    user_id: number | string;
    bot_id: number | string;
    target_id?: number | string | null;
    name: string;
    reason?: string;
};

/**
 * Marks every other pending proposal for the same service or container
 * (or, for a new one, the same name) by the same bot to the same user
 * replaced: only the latest card can be confirmed.
 */
export default async function replacePendingInfraProposals({ proposal_id, kind, user_id, bot_id, target_id, name, reason }: Params) {
    const now = Date.now();
    const changed = Boolean(Number(target_id));

    await BunSQLite.sql({
        sql: `UPDATE infra_proposals SET status = 'replaced', outcome = ?, decided_at = ?, updated_at = ?
            WHERE kind = ? AND user_id = ? AND bot_id = ? AND status = 'pending' AND id != ?
            AND (${changed ? "target_id = ?" : "target_id IS NULL AND lower(trim(name)) = lower(trim(?))"})`,
        values: [
            reason || `Replaced by proposal #${proposal_id}.`,
            now,
            now,
            kind,
            Number(user_id),
            Number(bot_id),
            Number(proposal_id),
            changed ? Number(target_id) : name,
        ],
    });
}
