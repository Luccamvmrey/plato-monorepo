import { z } from "zod";

/**
 * `targetSets`/`targetReps` são opcionais: um exercício adicionado no meio do treino
 * raramente tem prescrição pensada. Sem eles, o service herda a prescrição do
 * exercício substituído (na troca) ou usa um default explícito (no ad-hoc).
 */
export const addSessionExerciseSchema = z.object({
    exerciseId: z.number().int().positive("Exercise ID is required"),
    targetSets: z.number().int().positive().max(20).optional(),
    targetReps: z.number().int().positive().max(200).optional(),
    observation: z.string().optional(),
});

export const substituteSessionExerciseSchema = z.object({
    exerciseId: z.number().int().positive("Exercise ID is required"),
});

export const skipSessionExerciseSchema = z.object({
    skipped: z.boolean(),
});

/** Lista inteira a cada envio: são poucas linhas, e substituir evita conflito de edição. */
export const warmupSetsSchema = z.object({
    sets: z.array(z.object({
        // Null = sem carga (só a barra, mobilidade, peso corporal).
        weight: z.number().nonnegative().max(1000).nullable(),
        reps:   z.number().int().positive().max(100),
    })).max(10),
});

export type AddSessionExerciseInput = z.infer<typeof addSessionExerciseSchema>;
export type SubstituteSessionExerciseInput = z.infer<typeof substituteSessionExerciseSchema>;
export type SkipSessionExerciseInput = z.infer<typeof skipSessionExerciseSchema>;
export type WarmupSetsInput = z.infer<typeof warmupSetsSchema>;
