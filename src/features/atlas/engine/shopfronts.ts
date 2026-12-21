import { z } from "zod";

// The exporter stores the wall centre and a signed half-span in metres.
const finite = z.number().finite();
const shop = z.tuple([finite, finite, finite, finite]);
const metadata = z.object({ shopLights: z.array(shop) });
export type Shop = z.infer<typeof shop>;

export function shopfronts(extras: unknown): Shop[] {
  const result = metadata.safeParse(extras);
  return result.success
    ? result.data.shopLights.filter(([, , u, v]) => Math.hypot(u, v) >= 0.01)
    : [];
}
