import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import {
    ServiceHealthChecks,
    ServiceRestartPolicies,
    type ServiceHealthCheck,
    type ServiceRestartPolicy,
} from "@/src/dict/service-dict";

export const ServiceHealthCheckSchema = z.enum(
    ServiceHealthChecks.map((check) => check.value) as [ServiceHealthCheck, ...ServiceHealthCheck[]],
    "Pick how its health is checked",
);

export const ServiceRestartPolicySchema = z.enum(
    ServiceRestartPolicies.map((policy) => policy.value) as [ServiceRestartPolicy, ...ServiceRestartPolicy[]],
    "Pick when it is started again",
);

const IdSchema = z.coerce.number().int().positive();

/**
 * Everything a service is, as a form or a confirmed proposal saves it.
 * `bot_id` null runs it as the computer's main user (super admins only),
 * checked with the rest by `checkServiceData`.
 */
export const ServiceDataSchema = z.object({
    name: z.string().trim().min(1, "Give it a name").max(80, "Keep the name under 80 characters"),
    description: z.string().trim().max(1000).optional().default(""),
    computer_id: IdSchema,
    bot_id: IdSchema.nullable().optional(),
    workspace_id: IdSchema.nullable().optional(),
    command: z
        .string()
        .trim()
        .min(1, "Give the command it runs")
        .max(AppData.ServiceCommandMaxLength, `Keep the command under ${AppData.ServiceCommandMaxLength} characters`),
    dir: z.string().trim().max(AppData.ServiceDirMaxLength).optional().default(""),
    port: z.coerce.number().int().min(1).max(65535).nullable().optional(),
    health_check: ServiceHealthCheckSchema.optional().default("none"),
    health_target: z.string().trim().max(AppData.ServiceHealthTargetMaxLength).optional().default(""),
    health_timeout_seconds: z.coerce.number().int().min(1).max(120).optional().default(5),
    health_failures: z.coerce.number().int().min(1).max(20).optional().default(3),
    restart_policy: ServiceRestartPolicySchema.optional().default("always"),
    enabled: z.boolean().optional().default(true),
});

export type ServiceData = z.infer<typeof ServiceDataSchema>;

export const SaveServiceRequestSchema = ServiceDataSchema.extend({
    service_id: IdSchema.optional(),
});

export type SaveServiceRequest = z.infer<typeof SaveServiceRequestSchema>;

export const ServiceIdRequestSchema = z.object({
    service_id: IdSchema,
});

export const SetServiceEnabledRequestSchema = z.object({
    service_id: IdSchema,
    enabled: z.boolean(),
});

/**
 * What a bot proposes for a service: for a new one the whole of it; for
 * a change (`service_id`) only what changes. Never who it runs as or which
 * bot: those come from the run, and a change keeps them.
 */
export const ServiceProposalDataSchema = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(1000).optional(),
    computer_id: IdSchema.optional(),
    command: z.string().trim().min(1).max(AppData.ServiceCommandMaxLength).optional(),
    dir: z.string().trim().max(AppData.ServiceDirMaxLength).optional(),
    port: z.coerce.number().int().min(1).max(65535).nullable().optional(),
    health_check: ServiceHealthCheckSchema.optional(),
    health_target: z.string().trim().max(AppData.ServiceHealthTargetMaxLength).optional(),
    health_timeout_seconds: z.coerce.number().int().min(1).max(120).optional(),
    health_failures: z.coerce.number().int().min(1).max(20).optional(),
    restart_policy: ServiceRestartPolicySchema.optional(),
    enabled: z.boolean().optional(),
});

export type ServiceProposalData = z.infer<typeof ServiceProposalDataSchema>;
