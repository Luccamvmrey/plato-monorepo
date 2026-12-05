import { calculateE1RM, dedupeObservations, externalLoad, setVolume } from "@plato/shared";

/**
 * Sessão no formato que a LLM lê bem: um bloco por exercício, com as séries enxutas,
 * os comentários sem repetição e o que foi pulado. O formato cru do Prisma repete o
 * objeto inteiro do exercício em cada série e multiplica o payload.
 */

export const DIGEST_SESSION_SELECT = {
    id: true,
    startedAt: true,
    completedAt: true,
    trackingMode: true,
    autoCompleted: true,
    programId: true,
    workout: { select: { id: true, name: true } },
    sessionSet: {
        orderBy: { setNumber: "asc" as const },
        select: {
            exerciseId: true,
            setNumber: true,
            actualWeight: true,
            equipmentWeight: true,
            actualReps: true,
            rpe: true,
            excludedFromRecords: true,
            userObservation: true,
            exercise: { select: { name: true, loadType: true } },
        },
    },
    sessionExercise: {
        orderBy: { orderIndex: "asc" as const },
        select: {
            exerciseId: true,
            targetSets: true,
            targetReps: true,
            observation: true,
            skipped: true,
            origin: true,
            groupKey: true,
            groupType: true,
            exercise: { select: { name: true } },
        },
    },
} as const;

type DigestSet = {
    exerciseId: number;
    setNumber: number;
    actualWeight: number | null;
    equipmentWeight: number | null;
    actualReps: number;
    rpe: number | null;
    excludedFromRecords: boolean;
    userObservation: string | null;
    exercise: { name: string; loadType: string };
};

export type DigestableSession = {
    id: number;
    startedAt: Date;
    completedAt: Date | null;
    trackingMode: string;
    autoCompleted: boolean;
    programId: number | null;
    workout: { id: number; name: string } | null;
    sessionSet: DigestSet[];
    sessionExercise: {
        exerciseId: number;
        targetSets: number;
        targetReps: number;
        observation: string | null;
        skipped: boolean;
        origin: string;
        groupKey: string | null;
        groupType: string | null;
        exercise: { name: string };
    }[];
};

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Série mais pesada (carga total) entre as válidas; com empate, a de mais reps. */
export const bestSet = (sets: DigestSet[]): DigestSet | null => {
    const valid = sets.filter((set) => !set.excludedFromRecords);
    if (!valid.length) return null;
    return valid.reduce((best, set) => {
        const load = externalLoad(set);
        const bestLoad = externalLoad(best);
        return load > bestLoad || (load === bestLoad && set.actualReps > best.actualReps) ? set : best;
    });
};

/** e1RM da série, com a barra contada UMA vez. Null sem RPE ou sem carga. */
export const setE1rm = (set: DigestSet): number | null => {
    const load = externalLoad(set);
    return load > 0 && set.actualReps > 0 && set.rpe != null ? round1(calculateE1RM(load, set.actualReps, set.rpe)) : null;
};

export function digestSession(session: DigestableSession) {
    const setsByExercise = new Map<number, DigestSet[]>();
    for (const set of session.sessionSet) {
        const list = setsByExercise.get(set.exerciseId) ?? [];
        list.push(set);
        setsByExercise.set(set.exerciseId, list);
    }

    // Sessão nova tem snapshot (sessionExercise) com a ordem e o plano; legada só tem séries.
    const planned = session.sessionExercise.length
        ? session.sessionExercise
        : [...setsByExercise.entries()].map(([exerciseId, sets]) => ({
            exerciseId,
            targetSets: null,
            targetReps: null,
            observation: null,
            skipped: false,
            origin: null,
            groupKey: null,
            groupType: null,
            exercise: { name: sets[0].exercise.name },
        }));

    const exercises = planned.map((entry) => {
        const sets = setsByExercise.get(entry.exerciseId) ?? [];
        const comments = dedupeObservations(sets.map((set) => set.userObservation));
        return {
            exerciseId: entry.exerciseId,
            name: entry.exercise.name,
            plan: entry.targetSets !== null ? `${entry.targetSets}x${entry.targetReps}` : null,
            planObservation: entry.observation,
            skipped: entry.skipped,
            origin: entry.origin === "PRESCRIBED" ? undefined : entry.origin,
            group: entry.groupKey ? entry.groupType : undefined,
            sets: sets.map((set) => ({
                weight: set.actualWeight,
                ...(set.equipmentWeight ? { bar: set.equipmentWeight } : {}),
                reps: set.actualReps,
                rpe: set.rpe,
                ...(set.excludedFromRecords ? { excluded: true } : {}),
            })),
            volume: Math.round(sets.filter((set) => !set.excludedFromRecords).reduce((sum, set) => sum + setVolume(set), 0)),
            ...(comments.length ? { comments } : {}),
        };
    });

    return {
        id: session.id,
        workout: session.workout,
        date: (session.completedAt ?? session.startedAt).toISOString().split("T")[0],
        startedAt: session.startedAt,
        completedAt: session.completedAt,
        durationMinutes: session.completedAt
            ? Math.round((session.completedAt.getTime() - session.startedAt.getTime()) / 60000)
            : null,
        ...(session.trackingMode !== "FULL" ? { trackingMode: session.trackingMode } : {}),
        ...(session.autoCompleted ? { autoCompleted: true } : {}),
        exercises,
    };
}
