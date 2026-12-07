import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_INFRA_PROPOSALS, BunSQLiteTables } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import type { InfraProposalAction, InfraProposalKind } from "@/src/dict/infra-proposal-dict";
import type { CustomContainerProposalData } from "@/src/schemas/custom-container-schema";
import type { ServiceProposalData } from "@/src/schemas/service-schema";
import checkInfraProposal from "./check-infra-proposal";
import replacePendingInfraProposals from "./replace-pending-infra-proposals";

type Params = {
    kind: InfraProposalKind;
    user_id: number | string;
    bot_id: number | string;
    session_id: number | string;
    workspace_id?: number | string | null;
    target_id?: number | string | null;
    data: ServiceProposalData | CustomContainerProposalData;
    reason: string;
    /** `delete` proposes deleting `target_id`. */
    action?: InfraProposalAction;
};

/**
 * Stores a service or container a bot proposes (or deleting one), pending until the user
 * confirms it from its card (`checkInfraProposal` first). Nothing is
 * saved, started or pulled here. Returns its id.
 */
export default async function createInfraProposal({ kind, user_id, bot_id, session_id, workspace_id, target_id, data, reason, action }: Params) {
    const checked = await checkInfraProposal({ kind, user_id, bot_id, workspace_id, target_id, data, action });
    const now = Date.now();
    const res = await BunSQLite.insert<BUN_SQLITE_COBBLE_INFRA_PROPOSALS, (typeof BunSQLiteTables)[number]>({
        table: "infra_proposals",
        data: [
            {
                kind,
                action: checked.action,
                target_id: target_id ? Number(target_id) : undefined,
                name: checked.name,
                data: JSON.stringify(checked.data),
                reason,
                status: "pending",
                outcome: "",
                expires_at: now + AppData.ExtensionProposalTtlMs,
                user_id: Number(user_id),
                bot_id: Number(bot_id),
                session_id: Number(session_id),
                workspace_id: workspace_id ? Number(workspace_id) : undefined,
            },
        ],
    });
    const id = Number(res.singleRes?.id || res.postInsertReturn?.insertId);

    if (!res.success || !id) throw new Error(`Couldn't store the proposal: ${res.msg}`);

    await replacePendingInfraProposals({ proposal_id: id, kind, user_id, bot_id, target_id, name: checked.name });

    return id;
}
