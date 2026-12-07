import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import {
    CustomContainerRestartPolicies,
    CustomContainerSources,
    type CustomContainerRestartPolicy,
    type CustomContainerSource,
} from "@/src/dict/custom-container-dict";
import type { CustomContainerEnvRef, CustomContainerVolume } from "@/src/schemas/custom-container-schema";
import createInfraProposal from "@/src/functions/backend/db/infra-proposals/create-infra-proposal";
import grabInfraProposalView from "@/src/functions/backend/db/infra-proposals/grab-infra-proposal-view";
import infraProposalRef from "@/src/utils/infra-proposal-ref";
import type { HarnessTool } from "../../../types";
import describeInfraProposalForBot from "../services/describe-infra-proposal-for-bot";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    session_id: number | string;
    workspace_id?: number | string | null;
    onPropose: (params: { ref: string }) => void;
};

type Args = {
    container_id?: number;
    name?: string;
    slug?: string;
    description?: string;
    source?: CustomContainerSource;
    image?: string;
    dockerfile?: string;
    command?: string;
    env?: CustomContainerEnvRef[];
    port?: number | null;
    volumes?: CustomContainerVolume[];
    published_ports?: string[];
    restart_policy?: CustomContainerRestartPolicy;
    health_command?: string;
    cpus?: number;
    memory_mb?: number;
    reason: string;
};

/**
 * The coordinator proposes a custom container, or a change to one, for
 * the super admin to confirm from a card: from an image, or from a
 * Dockerfile the app builds. Env values never come from the bot: it names
 * variables and the Settings > Environment keys they're read from.
 */
export default function proposeContainerTool({ user_id, bot_id, session_id, workspace_id, onPropose }: Params): HarnessTool<Args> {
    const policies = CustomContainerRestartPolicies.map((item) => item.value) as [CustomContainerRestartPolicy, ...CustomContainerRestartPolicy[]];
    const sources = CustomContainerSources.map((item) => item.value) as [CustomContainerSource, ...CustomContainerSource[]];

    return {
        name: "propose_container",
        description: `Propose a custom container for the super admin to confirm: a docker container run beside the computers on the app's network, reached from every computer (and from the app, so an MCP server in it can be added at http://slug:port/...) at slug:port. Its image is either one from a registry (source image, image like postgres:17) or built by the app from a Dockerfile you write (source dockerfile, dockerfile with a FROM line; there is no build context, so it gets what it needs from FROM, RUN and downloads, never COPY of local files). Give name, slug (its hostname: lowercase letters, digits and dashes), the port it serves on inside, and the folders inside it to keep as volumes, each {name, target} (a database's data folder: {name: "pgdata", target: "/var/lib/postgresql/data"}). env lists its variables, each {name, key}: the value is read from Settings > Environment (general) under key when the container is made, never written by you; the card says which keys aren't set yet, so tell the user to add them there. Limits default to ${AppData.CustomContainerDefaultCpus} CPU and ${AppData.CustomContainerDefaultMemoryMb} MB. published_ports (host_port:container_port, on the host's loopback) only when something outside docker must reach it. To change one (ids from list_containers), give container_id and only what changes; a change recreates it, keeping its volumes. Files written with a heredoc in a RUN (RUN cat > app.js <<'EOF') come through whole. Check list_containers first. Nothing is pulled, built or started until the user confirms the card; once it is confirmed, wait_for_container says when it is up or why it failed (never poll its address from a computer).`,
        schema: z.object({
            container_id: z.number().int().positive().optional().describe("The container to change; leave out for a new one"),
            name: z.string().trim().min(1).max(80).optional(),
            slug: z.string().trim().min(2).max(40).optional().describe("Its hostname on the network"),
            description: z.string().trim().max(500).optional(),
            source: z.enum(sources).optional().describe("image (default) or dockerfile"),
            image: z.string().trim().min(1).max(300).optional().describe("For source image"),
            dockerfile: z.string().min(1).max(AppData.CustomContainerDockerfileMaxChars).optional().describe("For source dockerfile: the whole Dockerfile"),
            command: z.string().trim().max(2000).optional().describe("Empty: the image's own"),
            env: z
                .array(
                    z.object({
                        name: z.string().trim().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).describe("The variable's name inside the container"),
                        key: z.string().trim().min(1).max(200).describe("The Settings > Environment key its value comes from"),
                    }),
                )
                .max(AppData.CustomContainerEnvMaxVars)
                .optional(),
            port: z.number().int().min(1).max(65535).nullable().optional(),
            volumes: z
                .array(
                    z.object({
                        name: z.string().trim().min(1).max(63).describe("Its folder on the data volume, e.g. pgdata"),
                        target: z.string().trim().min(1).max(300).describe("The absolute path inside the container, e.g. /var/lib/postgresql/data"),
                    }),
                )
                .max(10)
                .optional(),
            published_ports: z.array(z.string().trim().min(1)).max(20).optional(),
            restart_policy: z.enum(policies).optional(),
            health_command: z.string().trim().max(1000).optional().describe("Run inside it with sh -c; exit 0 is healthy"),
            cpus: z.number().min(0.1).max(64).optional(),
            memory_mb: z.number().int().min(64).optional(),
            reason: z.string().trim().min(10, "Say why you propose it").max(2000).describe("Why you propose it and what the user asked for, shown on the card as your words"),
        }),
        run: async ({ args }) => {
            const { container_id, reason, ...data } = args;
            const id = await createInfraProposal({
                kind: "container",
                user_id,
                bot_id,
                session_id,
                workspace_id,
                target_id: container_id,
                data,
                reason,
            });

            onPropose({ ref: infraProposalRef({ id }) });

            return describeInfraProposalForBot({ view: await grabInfraProposalView({ proposal_id: id, user_id }) });
        },
    };
}
