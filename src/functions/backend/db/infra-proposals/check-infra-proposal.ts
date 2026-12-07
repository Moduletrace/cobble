import BunSQLite from "@moduletrace/bun-sqlite";
import type { InfraProposalAction, InfraProposalKind } from "@/src/dict/infra-proposal-dict";
import {
    CustomContainerDataSchema,
    type CustomContainerData,
    type CustomContainerProposalData,
} from "@/src/schemas/custom-container-schema";
import { ServiceDataSchema, type ServiceData, type ServiceProposalData } from "@/src/schemas/service-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import checkCustomContainerData from "../custom-containers/check-custom-container-data";
import { grabCustomContainer } from "../custom-containers/grab-custom-containers";
import grabBotComputers from "../computers/grab-bot-computers";
import checkServiceData from "../services/check-service-data";
import grabService from "../services/grab-service";
import resolveContainerEnv from "../custom-containers/resolve-container-env";

type Params = {
    kind: InfraProposalKind;
    /** The user deciding it (and the one it's proposed to). */
    user_id: number | string;
    bot_id: number | string;
    workspace_id?: number | string | null;
    target_id?: number | string | null;
    data: ServiceProposalData | CustomContainerProposalData;
    /** `delete` proposes deleting `target_id`; otherwise create or change. */
    action?: InfraProposalAction;
};

export type CheckedInfraProposal = {
    action: InfraProposalAction;
    name: string;
    /** For a new one all of it, for a change only what differs. */
    data: ServiceProposalData | CustomContainerProposalData;
    /** What Confirm would save, whole. */
    service?: ServiceData;
    container?: CustomContainerData;
    /** A container's env keys that Settings > Environment doesn't set. */
    missing_env: string[];
};

/**
 * Checks a service or container a bot proposes, when it proposes and
 * again on confirm, with the same checks a form's save runs except who
 * saves it: the card says who may confirm, and the save on confirm
 * checks it.
 * A service runs as the proposing bot, where it was proposed; a change is
 * to one of that bot's own (the coordinator's: any). A container is the
 * coordinator's to propose, its env references read from Settings >
 * Environment on confirm. Throws why when it can't.
 */
export default async function checkInfraProposal({ kind, user_id, bot_id, workspace_id, target_id, data, action }: Params): Promise<CheckedInfraProposal> {
    const bot = (
        await BunSQLite.sql<{ id: number; kind: string | null }>({ sql: `SELECT id, kind FROM bots WHERE id = ?`, values: [bot_id] })
    ).payload?.[0];

    if (!bot) throw new AppError(`The bot that proposed it is gone.`);

    if (action == "delete") return await checkDelete({ kind, is_coordinator: bot.kind == "coordinator", bot_id: bot.id, target_id });

    if (kind == "container") return await checkContainer({ user_id, is_coordinator: bot.kind == "coordinator", target_id, data: data as CustomContainerProposalData });

    const proposal = data as ServiceProposalData;

    if (target_id) {
        const current = await grabService({ service_id: target_id });

        if (bot.kind != "coordinator" && current.bot_id != bot.id) {
            throw new AppError(`Service #${target_id} isn't one of yours.`);
        }

        const changes: ServiceProposalData = {};

        for (const [key, value] of Object.entries(proposal) as [keyof ServiceProposalData, unknown][]) {
            if (value === undefined) continue;
            if ((current as Record<string, unknown>)[key] == value) continue;
            (changes as Record<string, unknown>)[key] = value;
        }

        if (!Object.keys(changes).length) throw new AppError(`That changes nothing on service #${current.id}.`);

        const service = parseWithSchema({
            schema: ServiceDataSchema,
            data: {
                ...current,
                ...changes,
                bot_id: current.bot_id,
                workspace_id: current.workspace_id,
            },
        });

        await checkServiceData({ user_id, data: service, service_id: current.id, skip_manager: true });

        return { action: "change", name: service.name, data: changes, service, missing_env: [] };
    }

    if (!proposal.name || !proposal.command) throw new AppError(`A new service needs a name and the command it runs.`);

    const computers = await grabBotComputers({ bot_id: bot.id, workspace_id });
    const computer_id = proposal.computer_id || computers.find((computer) => computer.connection != "ssh")?.id;

    if (!computer_id) throw new AppError(`You have no Docker computer here to run it on.`);

    const service = parseWithSchema({
        schema: ServiceDataSchema,
        data: {
            ...proposal,
            computer_id,
            bot_id: bot.id,
            workspace_id: workspace_id ? Number(workspace_id) : null,
            enabled: true,
        },
    });

    await checkServiceData({ user_id, data: service, skip_manager: true });

    return { action: "create", name: service.name, data: { ...proposal, computer_id: Number(computer_id) }, service, missing_env: [] };
}

async function checkContainer({
    user_id,
    is_coordinator,
    target_id,
    data,
}: {
    user_id: number | string;
    is_coordinator: boolean;
    target_id?: number | string | null;
    data: CustomContainerProposalData;
}): Promise<CheckedInfraProposal> {
    if (!is_coordinator) throw new AppError(`Only the coordinator proposes containers.`);

    if (target_id) {
        const current = await grabCustomContainer({ container_id: target_id });
        const changes: CustomContainerProposalData = {};

        for (const [key, value] of Object.entries(data) as [keyof CustomContainerProposalData, unknown][]) {
            if (value === undefined) continue;
            if (JSON.stringify((current.data as Record<string, unknown>)[key]) == JSON.stringify(value)) continue;
            (changes as Record<string, unknown>)[key] = value;
        }

        if (!Object.keys(changes).length) throw new AppError(`That changes nothing on container #${current.view.id}.`);

        const container = await checkCustomContainerData({
            user_id,
            skip_manager: true,
            skip_env: true,
            container_id: current.view.id,
            data: parseWithSchema({ schema: CustomContainerDataSchema, data: { ...current.data, ...changes } }),
        });
        const { missing } = await resolveContainerEnv({ refs: container.env });

        return { action: "change", name: container.name, data: changes, container, missing_env: missing };
    }

    if (!data.name || !data.slug || !(data.image || data.dockerfile)) {
        throw new AppError(`A new container needs a name, a hostname (slug), and an image or a Dockerfile.`);
    }

    const container = await checkCustomContainerData({
        user_id,
        skip_manager: true,
        skip_env: true,
        data: parseWithSchema({
            schema: CustomContainerDataSchema,
            data: { ...data, source: data.source || (data.dockerfile ? "dockerfile" : "image"), enabled: true },
        }),
    });
    const { missing } = await resolveContainerEnv({ refs: container.env });

    return { action: "create", name: container.name, data: { ...data, source: container.source }, container, missing_env: missing };
}

/**
 * Deleting a service (one that runs as the bot; the coordinator: any) or
 * a container (the coordinator's to propose). Its data is what the card
 * shows about what goes and what stays.
 */
async function checkDelete({
    kind,
    is_coordinator,
    bot_id,
    target_id,
}: {
    kind: InfraProposalKind;
    is_coordinator: boolean;
    bot_id: number;
    target_id?: number | string | null;
}): Promise<CheckedInfraProposal> {
    if (!Number(target_id)) throw new AppError(`Say which ${kind} to delete (its id from list_${kind}s).`);

    if (kind == "container") {
        if (!is_coordinator) throw new AppError(`Only the coordinator proposes deleting a container.`);

        const { view } = await grabCustomContainer({ container_id: target_id! });

        return {
            action: "delete",
            name: view.name,
            data: {
                slug: view.slug,
                ...(view.source == "dockerfile" ? { source: view.source } : { image: view.image }),
                volumes: view.volumes,
            },
            missing_env: [],
        };
    }

    const service = await grabService({ service_id: target_id! });

    if (!is_coordinator && Number(service.bot_id) != bot_id) throw new AppError(`Service #${service.id} isn't one of yours.`);

    return {
        action: "delete",
        name: service.name,
        data: { computer_id: service.computer_id, command: service.command, ...(service.port ? { port: service.port } : {}) },
        missing_env: [],
    };
}
