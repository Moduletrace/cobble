import type { BUN_SQLITE_COBBLE_INFRA_PROPOSALS } from "@/db/types/db";
import type { ExtensionProposalStatus } from "@/src/dict/extension-proposal-dict";
import { InfraProposalActions, type InfraProposalAction, type InfraProposalKind } from "@/src/dict/infra-proposal-dict";
import { CustomContainerProposalDataSchema, type CustomContainerProposalData } from "@/src/schemas/custom-container-schema";
import { ServiceProposalDataSchema, type ServiceProposalData } from "@/src/schemas/service-schema";
import parseWithSchema from "@/src/utils/parse-with-schema";
import parseJsonColumn from "../extensions/parse-json-column";

export type InfraProposalRecord = {
    id: number;
    kind: InfraProposalKind;
    action: InfraProposalAction;
    target_id: number | null;
    name: string;
    data: ServiceProposalData | CustomContainerProposalData;
    reason: string;
    status: ExtensionProposalStatus;
    outcome: string;
    result_id: number | null;
    expires_at: number;
    user_id: number;
    bot_id: number;
    session_id: number;
    workspace_id: number | null;
};

/**
 * An `infra_proposals` row with what it would save read and checked
 * again by its kind's schema.
 */
export default function parseInfraProposalRow({ row }: { row: BUN_SQLITE_COBBLE_INFRA_PROPOSALS }): InfraProposalRecord {
    const kind: InfraProposalKind = row.kind == "container" ? "container" : "service";
    const raw = parseJsonColumn<Record<string, unknown>>({ text: row.data, fallback: {} });

    return {
        id: Number(row.id),
        kind,
        action: InfraProposalActions.find((action) => action.value == row.action)?.value || "create",
        target_id: row.target_id ? Number(row.target_id) : null,
        name: row.name || "",
        data:
            kind == "container"
                ? parseWithSchema({ schema: CustomContainerProposalDataSchema, data: raw })
                : parseWithSchema({ schema: ServiceProposalDataSchema, data: raw }),
        reason: row.reason || "",
        status: (row.status || "pending") as ExtensionProposalStatus,
        outcome: row.outcome || "",
        result_id: row.result_id ? Number(row.result_id) : null,
        expires_at: Number(row.expires_at) || 0,
        user_id: Number(row.user_id),
        bot_id: Number(row.bot_id),
        session_id: Number(row.session_id),
        workspace_id: row.workspace_id ? Number(row.workspace_id) : null,
    };
}
