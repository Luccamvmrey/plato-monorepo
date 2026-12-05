/**
 * Adesão: o que a pessoa deixa de fazer do que foi planejado. O coach usa para trocar
 * exercício que sempre é pulado e para cobrar hábito (pesagem) sem depender de memória.
 */

export interface PrescribedEntry {
    exerciseId: number;
    name: string;
    skipped: boolean;
}

export interface ExerciseSkipRate {
    exerciseId: number;
    name: string;
    prescribed: number;
    skipped: number;
    /** 0 a 1, uma casa. */
    skipRate: number;
}

/** A partir de quantas prescrições a taxa de pulo diz alguma coisa. */
export const MIN_PRESCRIPTIONS_FOR_SKIP_RATE = 2;

const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Taxa de pulo por exercício, só dos que foram pulados ao menos uma vez e prescritos
 * vezes o bastante. Do mais pulado para o menos.
 */
export const summarizeSkips = (entries: readonly PrescribedEntry[]): ExerciseSkipRate[] => {
    const byExercise = new Map<number, ExerciseSkipRate>();

    for (const entry of entries) {
        const current = byExercise.get(entry.exerciseId)
            ?? { exerciseId: entry.exerciseId, name: entry.name, prescribed: 0, skipped: 0, skipRate: 0 };
        current.prescribed++;
        if (entry.skipped) current.skipped++;
        byExercise.set(entry.exerciseId, current);
    }

    return [...byExercise.values()]
        .filter((rate) => rate.skipped > 0 && rate.prescribed >= MIN_PRESCRIPTIONS_FOR_SKIP_RATE)
        .map((rate) => ({ ...rate, skipRate: round1(rate.skipped / rate.prescribed) }))
        .sort((a, b) => b.skipRate - a.skipRate || b.skipped - a.skipped);
};

export interface WeighInSummary {
    lastWeighInAt: Date | null;
    daysSinceLastWeighIn: number | null;
    weighInsInWindow: number;
    perWeek: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Frequência de pesagem nas últimas `windowDays`. */
export const summarizeWeighIns = (
    measuredAt: readonly Date[],
    { now = Date.now(), windowDays = 28 }: { now?: number; windowDays?: number } = {},
): WeighInSummary => {
    const sorted = [...measuredAt].sort((a, b) => b.getTime() - a.getTime());
    const last = sorted[0] ?? null;
    const inWindow = sorted.filter((date) => now - date.getTime() <= windowDays * DAY_MS).length;

    return {
        lastWeighInAt: last,
        daysSinceLastWeighIn: last ? Math.floor((now - last.getTime()) / DAY_MS) : null,
        weighInsInWindow: inWindow,
        perWeek: round1(inWindow / (windowDays / 7)),
    };
};
