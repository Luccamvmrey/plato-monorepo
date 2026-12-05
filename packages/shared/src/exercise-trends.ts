import { calculateE1RM } from "./e1rm";
import {
    countStall,
    getProgressionAdvice,
    summarizeExecution,
    type ExecutionSummary,
    type LoggedSet,
    type ProgressionExecution,
    type ProgressionVerdict,
} from "./progression";

/**
 * Tendência de um exercício DENTRO de um treino, para o coach achar o que travou.
 *
 * O escopo é o par (treino, exercício), o mesmo do motor de progressão no app: o
 * supino do dia pesado (6 reps) e o do dia leve (12 reps) progridem cada um na sua
 * escada. Misturar os dois faria a carga de trabalho alternar a cada sessão, e a
 * contagem de estagnação nunca passaria de 1.
 */

export interface TrendExecution extends ProgressionExecution {
    completedAt: Date | string;
    sets: LoggedSet[];
}

export type TrendStatus = "PROGRESSING" | "STALLED" | "REGRESSING" | "INSUFFICIENT_DATA";

export interface ExerciseTrend {
    status: TrendStatus;
    executions: number;
    /** Carga de trabalho (set mais pesado) da execução mais recente, SEM a barra: é o
     *  número que o app registra e prescreve. */
    workWeight: number | null;
    /** Peso da barra/equipamento nessa execução (0 sem barra). Carga total = soma dos dois. */
    workEquipmentWeight: number | null;
    /** Execuções seguidas na carga atual sem melhorar as reps mínimas. */
    stalledSessions: number;
    lastMaxRpe: number | null;
    /** Melhor e1RM das execuções mais antigas e das mais recentes da janela. */
    e1rmStart: number | null;
    e1rmEnd: number | null;
    e1rmChangePct: number | null;
    /** O que o app vai prescrever na próxima sessão. Null sem `targetReps`. */
    /**
     * O que o app vai prescrever. `stalledSessions` aqui é a contagem do app, sobre o
     * histórico dele (as últimas sessões do treino), e pode diferir da contagem da janela.
     */
    advice: { verdict: ProgressionVerdict; suggestedWeight: number | null; reason: string; stalledSessions: number } | null;
}

export const MIN_TREND_EXECUTIONS = 3;
export const STALL_THRESHOLD_SESSIONS = 3;
/** Queda de e1RM a partir da qual é regressão, e não ruído de um dia ruim. */
export const REGRESSION_THRESHOLD_PCT = -5;

const round1 = (value: number): number => Math.round(value * 10) / 10;

const bestE1rm = (execution: TrendExecution): number | null => {
    if (!execution.sets.length) return null;
    return Math.max(
        ...execution.sets.map((set) =>
            calculateE1RM(set.actualWeight, set.actualReps, set.rpe, set.equipmentWeight ?? 0),
        ),
    );
};

const maxOf = (values: (number | null)[]): number | null => {
    const known = values.filter((value): value is number => value !== null);
    return known.length ? Math.max(...known) : null;
};

/**
 * @param executions Do mais recente para o mais antigo, só com séries válidas (peso e
 *   RPE informados, fora de `excludedFromRecords`). Execução sem série é descartada.
 * @param options.targetReps Reps planejadas no treino; sem elas não há `advice`.
 * @param options.useE1rm False para carga que não é só externa (peso corporal,
 *   assistido): ali `actualWeight` não é a carga, e o e1RM sairia errado.
 * @param options.adviceHistory Histórico que o app usa para prescrever (as últimas 4
 *   sessões do treino). Sem ele, usa `executions`.
 */
export const analyzeExerciseTrend = (
    executions: readonly TrendExecution[],
    options: { targetReps?: number | null; useE1rm?: boolean; adviceHistory?: readonly ProgressionExecution[] } = {},
): ExerciseTrend => {
    const valid = executions.filter((execution) => execution.sets.length > 0);
    const summaries = valid
        .map(summarizeExecution)
        .filter((summary): summary is ExecutionSummary => summary !== null);

    const last = summaries[0] ?? null;
    const stalledSessions = last ? countStall(summaries, last.workWeight) : 0;

    // Terço mais recente contra o terço mais antigo: com poucas execuções um dia ruim
    // pesa menos do que comparar só a primeira com a última.
    const slice = Math.max(1, Math.floor(valid.length / 3));
    const useE1rm = options.useE1rm ?? true;
    const e1rmEnd = useE1rm && valid.length >= 2 ? maxOf(valid.slice(0, slice).map(bestE1rm)) : null;
    const e1rmStart = useE1rm && valid.length >= 2 ? maxOf(valid.slice(-slice).map(bestE1rm)) : null;
    const e1rmChangePct = e1rmStart && e1rmEnd !== null
        ? round1(((e1rmEnd - e1rmStart) / e1rmStart) * 100)
        : null;

    let status: TrendStatus;
    if (valid.length < MIN_TREND_EXECUTIONS) status = "INSUFFICIENT_DATA";
    else if (e1rmChangePct !== null && e1rmChangePct <= REGRESSION_THRESHOLD_PCT) status = "REGRESSING";
    else if (stalledSessions >= STALL_THRESHOLD_SESSIONS) status = "STALLED";
    else status = "PROGRESSING";

    const advice = options.targetReps
        ? getProgressionAdvice([...(options.adviceHistory ?? valid)], options.targetReps)
        : null;

    return {
        status,
        executions: valid.length,
        workWeight: last?.workWeight ?? null,
        workEquipmentWeight: last?.equipmentWeight ?? null,
        stalledSessions,
        lastMaxRpe: last?.maxRpe ?? null,
        e1rmStart: e1rmStart !== null ? round1(e1rmStart) : null,
        e1rmEnd: e1rmEnd !== null ? round1(e1rmEnd) : null,
        e1rmChangePct,
        advice: advice
            ? { verdict: advice.verdict, suggestedWeight: advice.suggestedWeight, reason: advice.reason, stalledSessions: advice.stalledSessions }
            : null,
    };
};
