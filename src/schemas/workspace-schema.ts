import { z } from "zod";
import { AppData } from "@/src/data/app-data";

const WorkspaceId = z.coerce.number().int().positive("Pick a workspace");
const Prompt = z.string().trim().max(AppData.PromptMaxLength, `Keep it under ${AppData.PromptMaxLength} characters`);

export const CreateWorkspaceRequestSchema = z.object({
    name: z.string().trim().min(1, "Give the workspace a name").max(60, "Keep the name under 60 characters"),
    description: z.string().trim().max(240, "Keep the description short").default(""),
    system_prompt: Prompt.default(""),
});

export type CreateWorkspaceRequest = z.infer<typeof CreateWorkspaceRequestSchema>;

export const UpdateWorkspaceRequestSchema = CreateWorkspaceRequestSchema.extend({
    workspace_id: WorkspaceId,
    archived: z.boolean().optional(),
});

export type UpdateWorkspaceRequest = z.infer<typeof UpdateWorkspaceRequestSchema>;

export const WorkspaceIdRequestSchema = z.object({
    workspace_id: WorkspaceId,
});

export type WorkspaceIdRequest = z.infer<typeof WorkspaceIdRequestSchema>;

export const WorkspaceBotRequestSchema = z.object({
    workspace_id: WorkspaceId,
    bot_id: z.coerce.number().int().positive("Pick a bot"),
});

export type WorkspaceBotRequest = z.infer<typeof WorkspaceBotRequestSchema>;

/**
 * Either one alone: the bot panel's memory tab saves the workspace memory
 * without rewriting the instructions here, and vice versa.
 */
export const UpdateWorkspaceBotRequestSchema = WorkspaceBotRequestSchema.extend({
    system_prompt: Prompt.optional(),
    memory: Prompt.optional(),
});

export type UpdateWorkspaceBotRequest = z.infer<typeof UpdateWorkspaceBotRequestSchema>;

/**
 * Who a user is in one workspace (`workspaces/set-user-role`). An empty
 * role clears it.
 */
export const SetWorkspaceUserRoleRequestSchema = z.object({
    workspace_id: WorkspaceId,
    user_id: z.coerce.number().int().positive("Pick a user"),
    role: z
        .string()
        .trim()
        .max(AppData.WorkspaceUserRoleMaxLength, `Keep it under ${AppData.WorkspaceUserRoleMaxLength} characters`)
        .default(""),
});

export type SetWorkspaceUserRoleRequest = z.infer<typeof SetWorkspaceUserRoleRequestSchema>;

/**
 * Which bots a member chats with in a workspace: every one (`limited`
 * false, the default), or only `bot_ids`.
 */
export const SetWorkspaceUserBotsRequestSchema = z.object({
    workspace_id: WorkspaceId,
    user_id: z.coerce.number().int().positive("Pick a user"),
    limited: z.coerce.boolean().default(false),
    bot_ids: z.array(z.coerce.number().int().positive()).max(500).default([]),
});

export type SetWorkspaceUserBotsRequest = z.infer<typeof SetWorkspaceUserBotsRequestSchema>;

export const WorkspaceComputerRequestSchema = z.object({
    workspace_id: WorkspaceId,
    computer_id: z.coerce.number().int().positive("Pick a computer"),
});

export type WorkspaceComputerRequest = z.infer<typeof WorkspaceComputerRequestSchema>;
