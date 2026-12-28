import { z } from "zod";

export const GetMemoryUpdateSchema = z.object({
    memory_update_id: z.coerce.number().int().positive("Pick a memory update"),
});

export const SaveMemoryReviewSettingSchema = z.object({
    enabled: z.boolean(),
});

export const UndoMemoryUpdateSchema = GetMemoryUpdateSchema.extend({
    /**
     * Which of its changes, by place.
     */
    index: z.coerce.number().int().min(0),
});
