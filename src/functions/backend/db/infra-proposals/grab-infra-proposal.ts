import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_INFRA_PROPOSALS } from "@/db/types/db";
import AppError from "@/src/utils/app-error";
import parseInfraProposalRow from "./parse-infra-proposal-row";

/**
 * One proposal made to this user, or an `AppError`.
 */
export default async function grabInfraProposal({ proposal_id, user_id }: { proposal_id: number | string; user_id: number | string }) {
    const row = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_INFRA_PROPOSALS>({
            sql: `SELECT * FROM infra_proposals WHERE id = ? AND user_id = ?`,
            values: [proposal_id, user_id],
        })
    ).payload?.[0];

    if (!row) throw new AppError(`That proposal doesn't exist.`);

    return parseInfraProposalRow({ row });
}
