import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import { customContainerVolumeName } from "@/src/utils/custom-container-specs";
import {
    CustomContainerRestartPolicies,
    CustomContainerSources,
    type CustomContainerRestartPolicy,
    type CustomContainerSource,
} from "@/src/dict/custom-container-dict";

const IdSchema = z.coerce.number().int().positive();

const EnvNamePattern = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const CustomContainerRestartPolicySchema = z.enum(
    CustomContainerRestartPolicies.map((policy) => policy.value) as [
        CustomContainerRestartPolicy,
        ...CustomContainerRestartPolicy[],
    ],
    "Pick when docker starts it again",
);

export const CustomContainerSourceSchema = z.enum(
    CustomContainerSources.map((source) => source.value) as [CustomContainerSource, ...CustomContainerSource[]],
    "Pick where its image comes from",
);

/**
 * One variable a container gets: its name inside the container, and the
 * install's general env (Settings > Environment) its value is read from
 * when the container is made. The value itself is never stored on the
 * container, sent to a page or seen by a bot.
 */
export const CustomContainerEnvRefSchema = z.object({
    name: z.string().trim().regex(EnvNamePattern, "A variable name is letters, digits and underscores, not starting with a digit"),
    key: z.string().trim().min(1, "Pick the env it is read from").max(200),
});

export type CustomContainerEnvRef = z.infer<typeof CustomContainerEnvRefSchema>;

/**
 * One folder a container keeps: its name (its folder on the data volume,
 * `DATA_DIR/containers/<id>/<name>`) and the path it is mounted at inside
 * the container. Kept when the container is recreated or deleted.
 */
export const CustomContainerVolumeSchema = z.preprocess(
    /**
     * A bare path is a volume from before volumes had names (a stored
     * proposal, an older bot's call): its name is read from the path.
     */
    (value) => (typeof value == "string" ? { name: customContainerVolumeName({ target: value }), target: value } : value),
    z.object({
        name: z.string().trim().min(1, "Give the volume a name").max(63),
        target: z.string().trim().min(1, "Give the path inside the container").max(300),
    }),
);

export type CustomContainerVolume = z.infer<typeof CustomContainerVolumeSchema>;

/**
 * Everything a custom container is, as the form or a confirmed proposal
 * saves it, checked again by `checkCustomContainerData`. It holds no
 * secret: env values live in Settings > Environment.
 */
export const CustomContainerDataSchema = z
    .object({
        name: z.string().trim().min(1, "Give it a name").max(80, "Keep the name under 80 characters"),
        slug: z.string().trim().min(2, "Give it a hostname").max(40),
        description: z.string().trim().max(1000).optional().default(""),
        source: CustomContainerSourceSchema.optional().default("image"),
        image: z
            .string()
            .trim()
            .max(300)
            .regex(/^([a-zA-Z0-9][a-zA-Z0-9._\-/:@]*)?$/, "That isn't an image name, e.g. postgres:17 or ghcr.io/owner/app:1.2")
            .optional()
            .default(""),
        dockerfile: z
            .string()
            .max(AppData.CustomContainerDockerfileMaxChars, `Keep the Dockerfile under ${AppData.CustomContainerDockerfileMaxChars} characters`)
            .optional()
            .default(""),
        command: z.string().trim().max(4000).optional().default(""),
        env: z
            .array(CustomContainerEnvRefSchema)
            .max(AppData.CustomContainerEnvMaxVars, `At most ${AppData.CustomContainerEnvMaxVars} variables`)
            .optional()
            .default([]),
        port: z.coerce.number().int().min(1).max(65535).nullable().optional(),
        volumes: z.array(CustomContainerVolumeSchema).max(10, "At most 10 volumes").optional().default([]),
        published_ports: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
        restart_policy: CustomContainerRestartPolicySchema.optional().default("unless-stopped"),
        health_command: z.string().trim().max(2000).optional().default(""),
        health_interval_seconds: z.coerce.number().int().min(5).max(3600).optional().default(30),
        health_retries: z.coerce.number().int().min(1).max(20).optional().default(3),
        restart_unhealthy: z.boolean().optional().default(true),
        cpus: z.coerce.number().min(0.1, "At least 0.1 CPU").max(64).optional().default(AppData.CustomContainerDefaultCpus),
        memory_mb: z.coerce
            .number()
            .int()
            .min(64, "At least 64 MB")
            .max(1024 * 1024)
            .optional()
            .default(AppData.CustomContainerDefaultMemoryMb),
        enabled: z.boolean().optional().default(true),
    })
    .superRefine((data, ctx) => {
        if (data.source == "image" && !data.image) {
            ctx.addIssue({ code: "custom", path: ["image"], message: "Give the image it runs, e.g. postgres:17" });
        }

        if (data.source == "dockerfile" && !data.dockerfile.trim()) {
            ctx.addIssue({ code: "custom", path: ["dockerfile"], message: "Write the Dockerfile it is built from" });
        }

        const names = data.env.map((ref) => ref.name);

        if (new Set(names).size != names.length) {
            ctx.addIssue({ code: "custom", path: ["env"], message: "Each variable name only once" });
        }

        if (new Set(data.volumes.map((volume) => volume.name)).size != data.volumes.length) {
            ctx.addIssue({ code: "custom", path: ["volumes"], message: "Each volume name only once" });
        }
    });

export type CustomContainerData = z.infer<typeof CustomContainerDataSchema>;

export const SaveCustomContainerRequestSchema = CustomContainerDataSchema.and(
    z.object({
        container_id: IdSchema.optional(),
    }),
);

export const CustomContainerIdRequestSchema = z.object({
    container_id: IdSchema,
});

export const CustomContainerActionRequestSchema = z.object({
    container_id: IdSchema,
    action: z.enum(["start", "stop", "restart", "recreate"]),
});

/**
 * What a bot proposes for a container: for a new one the whole of it,
 * for a change (`container_id`) only what changes. Its env is the same
 * list of references the form saves: a bot names variables and the
 * Environment keys they come from, never a value.
 */
export const CustomContainerProposalDataSchema = z
    .object({
        name: z.string().trim().min(1).max(80),
        slug: z.string().trim().min(2).max(40),
        description: z.string().trim().max(1000),
        source: CustomContainerSourceSchema,
        image: z.string().trim().max(300),
        dockerfile: z.string().max(AppData.CustomContainerDockerfileMaxChars),
        command: z.string().trim().max(4000),
        env: z.array(CustomContainerEnvRefSchema).max(AppData.CustomContainerEnvMaxVars),
        port: z.coerce.number().int().min(1).max(65535).nullable(),
        volumes: z.array(CustomContainerVolumeSchema).max(10),
        published_ports: z.array(z.string().trim().min(1).max(40)).max(10),
        restart_policy: CustomContainerRestartPolicySchema,
        health_command: z.string().trim().max(2000),
        health_interval_seconds: z.coerce.number().int().min(5).max(3600),
        health_retries: z.coerce.number().int().min(1).max(20),
        restart_unhealthy: z.boolean(),
        cpus: z.coerce.number().min(0.1).max(64),
        memory_mb: z.coerce.number().int().min(64).max(1024 * 1024),
    })
    .partial();

export type CustomContainerProposalData = z.infer<typeof CustomContainerProposalDataSchema>;
