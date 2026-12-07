import BunSQLite from "@moduletrace/bun-sqlite";
import type { CustomContainerProposalData } from "@/src/schemas/custom-container-schema";
import type { ServiceProposalData } from "@/src/schemas/service-schema";
import type { ExtensionProposalDetail, InfraProposalView } from "@/src/types";
import describeInfraProposalDetails from "@/src/utils/describe-infra-proposal-details";
import grabCrewRole from "../access/grab-crew-role";
import resolveContainerEnv from "../custom-containers/resolve-container-env";
import grabInfraProposal from "./grab-infra-proposal";

/**
 * A proposal as its card shows it to the user it was proposed to: its
 * details worked out from what Confirm would save, who may confirm it,
 * and the bot's reason beside them.
 */
export default async function grabInfraProposalView({
    proposal_id,
    user_id,
}: {
    proposal_id: number | string;
    user_id: number | string;
}): Promise<InfraProposalView> {
    const proposal = await grabInfraProposal({ proposal_id, user_id });
    const [bot, role] = await Promise.all([
        BunSQLite.sql<{ name: string; kind: string | null }>({ sql: `SELECT name, kind FROM bots WHERE id = ?`, values: [proposal.bot_id] }),
        grabCrewRole({ user_id }),
    ]);
    const bot_row = bot.payload?.[0];
    const service_data = proposal.kind == "service" ? (proposal.data as ServiceProposalData) : null;
    const container_data = proposal.kind == "container" ? (proposal.data as CustomContainerProposalData) : null;
    const computer = service_data?.computer_id
        ? (await BunSQLite.sql<{ name: string }>({ sql: `SELECT name FROM computers WHERE id = ?`, values: [service_data.computer_id] })).payload?.[0]
              ?.name || null
        : null;
    const missing = container_data?.env?.length ? (await resolveContainerEnv({ refs: container_data.env })).missing : [];
    const runs_as_bot =
        proposal.kind == "service" && proposal.target_id
            ? ((await BunSQLite.sql<{ bot_id: number | null; kind: string | null }>({
                  sql: `SELECT s.bot_id, b.kind FROM services s LEFT JOIN bots b ON b.id = s.bot_id WHERE s.id = ?`,
                  values: [proposal.target_id],
              })).payload?.[0] ?? null)
            : null;
    const main_user =
        proposal.kind == "service" &&
        (runs_as_bot ? !runs_as_bot.bot_id || runs_as_bot.kind == "coordinator" : bot_row?.kind == "coordinator");
    const needs_super = proposal.kind == "container" || main_user;
    const details: ExtensionProposalDetail[] = describeInfraProposalDetails({
        kind: proposal.kind,
        action: proposal.action,
        data: proposal.data,
        computer_name: computer,
        runs_as: proposal.kind == "service" ? (main_user ? "the computer's main user (sudo)" : `${bot_row?.name || "the bot"}'s own account (cb-${proposal.bot_id})`) : null,
        missing_env: missing,
    });

    return {
        id: proposal.id,
        kind: proposal.kind,
        action: proposal.action,
        target_id: proposal.target_id,
        name: proposal.name,
        bot_id: proposal.bot_id,
        bot_name: bot_row?.name || "The bot",
        status: proposal.status,
        expired: proposal.status == "pending" && proposal.expires_at < Date.now(),
        expires_at: proposal.expires_at,
        outcome: proposal.outcome,
        result_id: proposal.result_id,
        details,
        confirmer: needs_super ? "the super admin" : "an admin",
        can_confirm: needs_super ? role == "super_admin" : role != "member",
        reason: proposal.reason,
    };
}
