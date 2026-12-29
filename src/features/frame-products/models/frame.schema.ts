import { z } from "zod";

export const frameIdSchema = z.uuid();

const frameCreatorSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
});

export const frameSummarySchema = z.object({
  id: frameIdSchema,
  title: z.string(),
  price: z.number().int().nonnegative(),
  previewImageUrl: z.string().nullable(),
  backgroundColor: z.string(),
  createdAt: z.iso.datetime(),
  creator: frameCreatorSchema,
});

export const frameDetailSchema = frameSummarySchema.extend({
  description: z.string(),
  layout: z.enum(["VERTICAL_FOUR_CUT"]),
});

export const frameListResponseSchema = z.object({
  items: z.array(frameSummarySchema),
  pagination: z.object({
    page: z.number().int().min(1).max(1000),
    limit: z.number().int().min(1).max(50),
    hasNext: z.boolean(),
  }),
});

export const frameDetailResponseSchema = z.object({
  item: frameDetailSchema,
});

export type FrameSummary = z.infer<typeof frameSummarySchema>;
export type FrameDetail = z.infer<typeof frameDetailSchema>;
export type FrameListResponse = z.infer<typeof frameListResponseSchema>;
export type FrameDetailResponse = z.infer<typeof frameDetailResponseSchema>;
