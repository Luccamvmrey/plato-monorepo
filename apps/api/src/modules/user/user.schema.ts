import { z } from "zod";

export const updateBetaSchema = z.object({ enabled: z.boolean() });

export type UpdateBetaInput = z.infer<typeof updateBetaSchema>;

export const updateCoachAutonomySchema = z.object({ level: z.enum(["ASK", "ADJUST", "FULL"]) });

export type UpdateCoachAutonomyInput = z.infer<typeof updateCoachAutonomySchema>;
