import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import saveCustomContainer from "../custom-containers/save-custom-container";
import controlCustomContainer from "../custom-containers/control-custom-container";
import controlService from "../services/control-service";
import saveService from "../services/save-service";
import checkInfraProposal from "./check-infra-proposal";
import grabInfraProposal from "./grab-infra-proposal";
import replacePendingInfraProposals from "./replace-pending-infra-proposals";

type Params = {
    user_id: number | string;
    proposal_id: number | string;
    decision: "confirm" | "reject";
};

/**
 * The user decided a proposal from its card. Claims it once (only while
 * pending, and a confirm only before it expires), then for a confirm
 * checks it again and saves it with Settings' own helpers, as that user.
 * What happened is recorded as its `outcome`, which the card tells the
 * bot. Returns the proposal.
 */
export default async function decideInfraProposal({ user_id, proposal_id, decision }: Params) {
    const proposal = await grabInfraProposal({ proposal_id, user_id });
    const now = Date.now();
    const status = decision == "confirm" ? "confirmed" : "rejected";
    const claimed = await BunSQLite.sql<{ id: number }>({
        sql: `UPDATE infra_proposals SET status = ?, decided_at = ?, updated_at = ?
            WHERE id = ? AND status = 'pending' ${decision == "confirm" ? "AND expires_at > ?" : ""} RETURNING id`,
        values: [status, now, now, proposal.id, ...(decision == "confirm" ? [now] : [])],
    });

    if (!claimed.payload?.[0]) {
        if (proposal.status != "pending") throw new AppError(`This proposal was already ${proposal.status}.`);
        throw new AppError(`This proposal expired. Ask the bot to propose it again.`);
    }

    if (decision == "reject") {
        await BunSQLite.sql({
            sql: `UPDATE infra_proposals SET outcome = 'Rejected. Nothing was changed.' WHERE id = ?`,
            values: [proposal.id],
        });

        return proposal;
    }

    await replacePendingInfraProposals({
        proposal_id: proposal.id,
        kind: proposal.kind,
        user_id: proposal.user_id,
        bot_id: proposal.bot_id,
        target_id: proposal.target_id,
        name: proposal.name,
        reason: `Replaced by proposal #${proposal.id}, which was confirmed.`,
    });

    try {
        const checked = await checkInfraProposal({
            kind: proposal.kind,
            user_id,
            bot_id: proposal.bot_id,
            workspace_id: proposal.workspace_id,
            target_id: proposal.target_id,
            data: proposal.data,
            action: proposal.action,
        });
        let outcome = "";
        let result_id = 0;

        if (checked.action == "delete") {
            if (proposal.kind == "service") {
                const service = await controlService({ user_id, service_id: proposal.target_id!, action: "delete" });

                outcome = `Deleted service #${service.id} (${service.name}): its process was stopped and its log deleted. Its files stay.`;
            } else {
                await controlCustomContainer({ user_id, container_id: proposal.target_id!, action: "delete" });

                outcome = `Deleted container #${proposal.target_id} (${checked.name}). Its volumes' folders stay on the data volume.`;
            }

            result_id = Number(proposal.target_id);
        } else if (checked.service) {
            const service = await saveService({ user_id, data: checked.service, service_id: proposal.target_id });

            result_id = service.id;
            outcome = `${proposal.target_id ? "Changed" : "Saved"} service #${service.id} (${service.name}) on ${service.computer_name}: ${
                service.status == "failed" ? `it isn't running: ${service.last_error || "unknown error"}` : `it is ${service.status}`
            }.${service.address ? ` Other containers reach it at ${service.address}.` : ""}`;
        } else if (checked.container) {
            if (checked.missing_env.length) {
                throw new AppError(
                    `Set ${checked.missing_env.join(", ")} in Settings > Environment (general) first, then confirm again: a container reads its env from there.`,
                );
            }

            const saved = await saveCustomContainer({ user_id, data: checked.container, container_id: proposal.target_id });

            result_id = saved.id;
            outcome = `${proposal.target_id ? "Changed" : "Saved"} container #${saved.id} (${checked.container.name}).${
                saved.provisioning ? " It is being set up; computers will reach it at " + (checked.container.port ? `${checked.container.slug}:${checked.container.port}` : checked.container.slug) + "." : ""
            }`;
        }

        await BunSQLite.sql({
            sql: `UPDATE infra_proposals SET outcome = ?, result_id = ?, updated_at = ? WHERE id = ?`,
            values: [outcome, result_id || null, Date.now(), proposal.id],
        });
    } catch (error) {
        const message = (error instanceof Error ? error.message : String(error)).slice(0, 2000);

        await BunSQLite.sql({
            sql: `UPDATE infra_proposals SET status = 'failed', outcome = ?, updated_at = ? WHERE id = ?`,
            values: [`${proposal.action == "delete" ? "Couldn't delete it" : "Couldn't save it"}: ${message}`, Date.now(), proposal.id],
        });
    }

    return proposal;
}
