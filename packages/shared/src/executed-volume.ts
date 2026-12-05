/**
 * Volume EXECUTADO por grupo muscular, em séries, numa janela recente.
 *
 * Irmão de `planned-volume.ts`: mesma unidade (série) e mesma regra (só `targetMuscle`),
 * para "planejado × feito" ser uma comparação direta. A tonelagem fica em `volume.ts`.
 *
 * Responde ao coach três perguntas: quanto cada grupo recebeu esta semana, se isso está
 * acima ou abaixo do normal da pessoa, e o que ainda está se recuperando (72h).
 */

/** O que basta de uma série para contá-la. */
export interface ExecutedSet {
    targetMuscle: string;
    excludedFromRecords: boolean;
}

/** Sessão concluída. Datas como `Date` (Prisma) ou `string` (JSON). */
export interface ExecutedSession {
    completedAt: Date | string;
    /** "SIMPLE" grava toda série com `excludedFromRecords`, mas a série foi feita. */
    trackingMode: string;
    sets: readonly ExecutedSet[];
}

export interface ExecutedMuscleVolume {
    muscle: string;
    setsLast7d: number;
    /** Sessões dos últimos 7 dias que tiveram ao menos uma série do grupo. */
    sessionsLast7d: number;
    setsLast72h: number;
    /**
     * Média semanal das semanas anteriores aos últimos 7 dias (até 4). Null quando há
     * menos de uma semana de histórico antes disso: "não sei" não é "zero".
     */
    weeklyAvgBefore: number | null;
}

export interface ExecutedVolumeSummary {
    muscles: ExecutedMuscleVolume[];
    sessionsLast7d: number;
    /** Mesma janela e mesma regra de null de `weeklyAvgBefore`. */
    sessionsPerWeekBefore: number | null;
    /** Semanas de fato cobertas pela média (0 a 4, uma casa). */
    weeksBefore: number;
}

const HOUR_MS = 3_600_000;
const WEEK_MS = 7 * 24 * HOUR_MS;
export const EXECUTED_VOLUME_BASELINE_WEEKS = 4;

const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * Série conta como feita, exceto quando foi marcada inválida numa sessão completa
 * (erro de digitação, placeholder). Em sessão SIMPLE a marca é automática e não diz
 * nada sobre a série ter acontecido.
 */
const countsAsDone = (set: ExecutedSet, session: ExecutedSession): boolean =>
    session.trackingMode === "SIMPLE" || !set.excludedFromRecords;

/**
 * @param sessions Sessões concluídas; podem vir além da janela, quem filtra é aqui.
 * @param options.historyStart Primeira sessão concluída da pessoa. Sem ela, a média
 *   assume que a janela inteira de 4 semanas existia, e quem começou há 10 dias teria
 *   a média diluída por semanas em que nem usava o app.
 * @param options.plannedMuscles Grupos do plano: entram com zero se não foram treinados,
 *   que é justamente o caso que o coach precisa ver.
 */
export const summarizeExecutedVolume = (
    sessions: readonly ExecutedSession[],
    options: { now?: number; historyStart?: Date | string | null; plannedMuscles?: readonly string[] } = {},
): ExecutedVolumeSummary => {
    const now = options.now ?? Date.now();
    const weekStart = now - WEEK_MS;
    const recoveryStart = now - 72 * HOUR_MS;
    const baselineStart = weekStart - EXECUTED_VOLUME_BASELINE_WEEKS * WEEK_MS;

    const historyStart = options.historyStart != null ? new Date(options.historyStart).getTime() : baselineStart;
    const coveredFrom = Math.max(baselineStart, Number.isFinite(historyStart) ? historyStart : baselineStart);
    const weeksBefore = Math.min(EXECUTED_VOLUME_BASELINE_WEEKS, Math.max(0, (weekStart - coveredFrom) / WEEK_MS));
    const hasBaseline = weeksBefore >= 1;

    const byMuscle = new Map<string, { last7: number; sessions7: number; last72: number; before: number }>();
    const entryFor = (muscle: string) => {
        let entry = byMuscle.get(muscle);
        if (!entry) {
            entry = { last7: 0, sessions7: 0, last72: 0, before: 0 };
            byMuscle.set(muscle, entry);
        }
        return entry;
    };

    for (const muscle of options.plannedMuscles ?? []) entryFor(muscle);

    let sessionsLast7d = 0;
    let sessionsBefore = 0;

    for (const session of sessions) {
        const at = new Date(session.completedAt).getTime();
        if (!Number.isFinite(at) || at > now) continue;

        const inWeek = at > weekStart;
        const inRecovery = at > recoveryStart;
        const inBaseline = !inWeek && at > baselineStart;
        if (!inWeek && !inBaseline) continue;

        if (inWeek) sessionsLast7d++;
        else sessionsBefore++;

        const setsByMuscle = new Map<string, number>();
        for (const set of session.sets) {
            if (!countsAsDone(set, session)) continue;
            setsByMuscle.set(set.targetMuscle, (setsByMuscle.get(set.targetMuscle) ?? 0) + 1);
        }

        for (const [muscle, count] of setsByMuscle) {
            const entry = entryFor(muscle);
            if (inWeek) {
                entry.last7 += count;
                entry.sessions7++;
                if (inRecovery) entry.last72 += count;
            } else {
                entry.before += count;
            }
        }
    }

    const muscles = [...byMuscle.entries()]
        .map(([muscle, entry]): ExecutedMuscleVolume => ({
            muscle,
            setsLast7d: entry.last7,
            sessionsLast7d: entry.sessions7,
            setsLast72h: entry.last72,
            weeklyAvgBefore: hasBaseline ? round1(entry.before / weeksBefore) : null,
        }))
        .sort((a, b) => b.setsLast7d - a.setsLast7d || a.muscle.localeCompare(b.muscle));

    return {
        muscles,
        sessionsLast7d,
        sessionsPerWeekBefore: hasBaseline ? round1(sessionsBefore / weeksBefore) : null,
        weeksBefore: round1(weeksBefore),
    };
};
