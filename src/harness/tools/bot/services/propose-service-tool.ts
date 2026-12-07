import { z } from "zod";
import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import { ServiceHealthChecks, ServiceRestartPolicies, type ServiceHealthCheck, type ServiceRestartPolicy } from "@/src/dict/service-dict";
import createInfraProposal from "@/src/functions/backend/db/infra-proposals/create-infra-proposal";
import grabInfraProposalView from "@/src/functions/backend/db/infra-proposals/grab-infra-proposal-view";
import computerRunDirs from "@/src/utils/computer-work-dirs";
import infraProposalRef from "@/src/utils/infra-proposal-ref";
import type { HarnessTool } from "../../../types";
import describeInfraProposalForBot from "./describe-infra-proposal-for-bot";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    session_id: number | string;
    workspace_id?: number | string | null;
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
    is_coordinator?: boolean;
    onPropose: (params: { ref: string }) => void;
};

type Args = {
    service_id?: number;
    name?: string;
    description?: string;
    computer_id?: number;
    command?: string;
    dir?: string;
    port?: number | null;
    health_check?: ServiceHealthCheck;
    health_target?: string;
    health_timeout_seconds?: number;
    health_failures?: number;
    restart_policy?: ServiceRestartPolicy;
    reason: string;
};

/**
 * Lets a bot propose a service that runs as it, or a change to one of its
 * own, for the user to confirm from a card. Nothing is saved or started
 * until they do.
 */
export default function proposeServiceTool({ user_id, bot_id, session_id, workspace_id, computers, is_coordinator, onPropose }: Params): HarnessTool<Args> {
    const dirs = computerRunDirs({ bot_id, bot_kind: is_coordinator ? "coordinator" : null, user_id, workspace_id });
    const listed = computers
        .filter((computer) => computer.connection != "ssh")
        .map((computer) => `${computer.id} (${computer.name || computer.kind})`)
        .join(", ");
    const checks = ServiceHealthChecks.map((check) => check.value) as [ServiceHealthCheck, ...ServiceHealthCheck[]];
    const policies = ServiceRestartPolicies.map((policy) => policy.value) as [ServiceRestartPolicy, ...ServiceRestartPolicy[]];

    return {
        name: "propose_service",
        description: `Propose a service for the user to confirm: a long-running process (a web server, an API, a worker, a bridge) the app keeps running on one of your computers, as ${
            is_coordinator ? "the computer's main user (gem, with sudo)" : "your own account"
        }, checked every minute and started again by its restart policy. Use it instead of nohup or & when something must keep running past this run, survive crashes and restarts, or be reached by other containers (give its port: they reach it at the computer's hostname:port, shown by list_services). ${
            listed ? `Your Docker computers here: ${listed}.` : "You have no Docker computer here, so you can't run one."
        } The command runs with bash -lc and must stay in the foreground (no &, no nohup). dir is the folder it starts in, relative: tried in your ~ (${dirs.cwd}) first, then your bot folder (${dirs.bot_dir}); empty is the bot folder. health_check: http (health_target a path like /health on 127.0.0.1:port, or a full URL), tcp (the port), command (exit 0 passes), or none. To change one of your services (ids from list_services), give service_id and only what changes. Check list_services first. Nothing is saved or started until the user presses Confirm on the card; ${
            is_coordinator ? "only the super admin can confirm one running as the main user" : "only an admin can confirm, so tell a member user that an admin has to"
        }. Never start the same process by hand meanwhile.`,
        schema: z.object({
            service_id: z.number().int().positive().optional().describe("The service to change; leave out for a new one"),
            name: z.string().trim().min(1).max(80).optional(),
            description: z.string().trim().max(500).optional(),
            computer_id: z.number().int().positive().optional().describe("Leave out for your current computer; can't change on an existing one"),
            command: z.string().trim().min(1).max(AppData.ServiceCommandMaxLength).optional(),
            dir: z.string().trim().max(AppData.ServiceDirMaxLength).optional(),
            port: z.number().int().min(1).max(65535).nullable().optional(),
            health_check: z.enum(checks).optional(),
            health_target: z.string().trim().max(AppData.ServiceHealthTargetMaxLength).optional(),
            health_timeout_seconds: z.number().int().min(1).max(120).optional(),
            health_failures: z.number().int().min(1).max(100).optional(),
            restart_policy: z.enum(policies).optional().describe("always (default), on-failure (a clean exit stays stopped), never"),
            reason: z.string().trim().min(10, "Say why you propose it").max(2000).describe("Why you propose it and what the user asked for, shown on the card as your words"),
        }),
        run: async ({ args }) => {
            const { service_id, reason, ...data } = args;
            const id = await createInfraProposal({
                kind: "service",
                user_id,
                bot_id,
                session_id,
                workspace_id,
                target_id: service_id,
                data: { ...data, computer_id: service_id ? undefined : data.computer_id || Number(computers.find((c) => c.connection != "ssh")?.id) || undefined },
                reason,
            });

            onPropose({ ref: infraProposalRef({ id }) });

            return describeInfraProposalForBot({ view: await grabInfraProposalView({ proposal_id: id, user_id }) });
        },
    };
}
