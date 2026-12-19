import { z } from "zod";

export const placeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  aliases: z.array(z.string()),
  category: z.string(),
  subcategory: z.string().optional(),
  address: z.string(),
  locality: z.string(),
  postcode: z.string().optional(),
  x: z.number().finite(),
  y: z.number().finite(),
  building: z.string().optional(),
  sources: z.array(z.string()).nonempty(),
  updated: z.string().optional(),
  status: z.string().optional(),
  confidence: z.number().optional(),
});
export type PlaceRecord = z.infer<typeof placeSchema>;
const result = placeSchema.extend({
  distance: z.number(),
  inScene: z.boolean(),
  reason: z.string(),
  score: z.number(),
});
export type SearchPlace = z.infer<typeof result>;
export const pageSchema = z.object({
  items: z.array(result),
  next: z.number().nullable(),
  fallback: z.literal("number").optional(),
});
export type SearchPage = z.infer<typeof pageSchema>;
const metre = z.number().finite().min(-50000).max(50000);
export const requestSchema = z.object({
  q: z.string().trim().max(200),
  x: metre,
  y: metre,
  scope: z.enum(["auto", "view", "district", "city", "nearby"]).optional(),
  bounds: z.tuple([metre, metre, metre, metre]).optional(),
  offset: z.number().int().min(0).max(500).optional(),
  limit: z.number().int().min(1).max(25).optional(),
  building: z.string().min(1).max(100).optional(),
});
export type SearchRequest = z.infer<typeof requestSchema>;
