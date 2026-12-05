import { describe, expect, it } from "vitest";
import {
    advanceAdvice,
    bandIncrement,
    buildAdviceChain,
    countStall,
    formatWeightPtBr,
    getProgressionAdvice,
    inferIncrement,
    roundToIncrement,
    summarizeExecution,
    type ExecutionSummary,
    type ProgressionExecution,
} from "./progression";

/** [peso, reps, rpe, barra?] por set. */
type SetTuple = [number, number, number, number?];

const execution = (...sets: SetTuple[]): ProgressionExecution => ({
    sets: sets.map(([actualWeight, actualReps, rpe, equipmentWeight]) => ({
        actualWeight,
        actualReps,
        rpe,
        equipmentWeight: equipmentWeight ?? null,
    })),
});

const summaries = (...executions: ProgressionExecution[]): ExecutionSummary[] =>
    executions.map(summarizeExecution).filter((s): s is ExecutionSummary => s !== null);

describe("formatWeightPtBr e roundToIncrement", () => {
    it("formata com vírgula e sem casa decimal sobrando", () => {
        expect(formatWeightPtBr(62.5)).toBe("62,5");
        expect(formatWeightPtBr(60)).toBe("60");
    });

    it("arredonda para o múltiplo mais próximo do incremento", () => {
        expect(roundToIncrement(54, 2.5)).toBe(55);
        expect(roundToIncrement(11.04, 0)).toBe(11);
    });
});

describe("summarizeExecution", () => {
    it("em rampa, a carga de trabalho é o set mais pesado", () => {
        const summary = summarizeExecution(execution([40, 10, 7], [45, 8, 8], [50, 6, 9]));

        expect(summary).toEqual({
            workWeight: 50,
            minReps: 6,
            maxRpe: 9,
            equipmentWeight: 0,
            setsAtWorkWeight: 1,
            totalReps: 6,
        });
    });

    it("drop set não derruba reps nem RPE da carga de trabalho", () => {
        const summary = summarizeExecution(execution([50, 8, 8], [50, 7, 9], [20, 15, 10]));

        expect(summary).toMatchObject({ workWeight: 50, minReps: 7, maxRpe: 9, setsAtWorkWeight: 2 });
    });

    it("execução sem sets devolve null", () => {
        expect(summarizeExecution(execution())).toBeNull();
    });
});

describe("inferIncrement", () => {
    it("mede o menor salto entre cargas de trabalho de sessões diferentes", () => {
        const s = summaries(execution([50, 8, 8]), execution([47.5, 8, 8]), execution([45, 8, 8]));
        expect(inferIncrement(s, 50)).toBe(2.5);
    });

    it("ignora o salto da rampa dentro de uma mesma sessão", () => {
        // Rampa 78→80 numa sessão só: o degrau de 2 kg não é progressão.
        const s = summaries(execution([78, 8, 8], [80, 8, 8]));
        expect(inferIncrement(s, 80)).toBe(bandIncrement(80));
    });

    it("limita o incremento entre 1 e 10 kg", () => {
        expect(inferIncrement(summaries(execution([20.5, 8, 8]), execution([20, 8, 8])), 20.5)).toBe(1);
        expect(inferIncrement(summaries(execution([100, 8, 8]), execution([80, 8, 8])), 100)).toBe(10);
    });

    it("sem duas cargas distintas, cai no fallback por faixa", () => {
        expect(bandIncrement(15)).toBe(1);
        expect(bandIncrement(40)).toBe(2.5);
        expect(bandIncrement(80)).toBe(5);
    });
});

describe("countStall", () => {
    it("conta execuções seguidas na mesma carga sem melhorar as reps", () => {
        const s = summaries(
            execution([50, 8, 8]),
            execution([50, 8, 8]),
            execution([50, 8, 8]),
            execution([47.5, 10, 8]),
        );
        expect(countStall(s, 50)).toBe(3);
    });

    it("para de contar quando a execução mais nova melhorou as reps", () => {
        const s = summaries(execution([50, 9, 8]), execution([50, 8, 8]));
        expect(countStall(s, 50)).toBe(1);
    });
});

describe("getProgressionAdvice", () => {
    // targetReps 8 → faixa 8–10.
    const TARGET = 8;

    it("sem histórico pede uma carga de referência", () => {
        for (const history of [[], [execution()]]) {
            const advice = getProgressionAdvice(history, TARGET);
            expect(advice.verdict).toBe("NO_HISTORY");
            expect(advice.suggestedWeight).toBeNull();
            expect(advice.suggestedReps).toBe(8);
            expect(advice.repRange).toEqual({ min: 8, max: 10 });
        }
    });

    it("fechou o topo da faixa no RPE default (8): sobe a carga", () => {
        const advice = getProgressionAdvice(
            [execution([60, 10, 8], [60, 10, 8]), execution([57.5, 10, 8])],
            TARGET,
        );

        expect(advice.verdict).toBe("INCREASE");
        expect(advice.suggestedWeight).toBe(62.5);
        expect(advice.suggestedReps).toBe(8);
        expect(advice.reason).toContain("62,5 kg");
        expect(advice.scope).toBe("history");
    });

    it("topo da faixa a RPE 9: consolida antes de subir", () => {
        const advice = getProgressionAdvice([execution([60, 10, 9])], TARGET);

        expect(advice.verdict).toBe("HOLD");
        expect(advice.suggestedWeight).toBe(60);
        expect(advice.suggestedReps).toBe(10);
    });

    it("RPE 10 veta e repete a carga", () => {
        const advice = getProgressionAdvice([execution([60, 9, 10])], TARGET);

        expect(advice.verdict).toBe("REPEAT");
        expect(advice.suggestedWeight).toBe(60);
        expect(advice.suggestedReps).toBe(8);
    });

    it("abaixo do piso da faixa repete a carga", () => {
        expect(getProgressionAdvice([execution([60, 6, 8])], TARGET).verdict).toBe("REPEAT");
    });

    it("dentro da faixa mantém a carga e pede uma rep a mais", () => {
        const advice = getProgressionAdvice([execution([60, 8, 8])], TARGET);

        expect(advice.verdict).toBe("HOLD");
        expect(advice.suggestedReps).toBe(9);
    });

    it("três sessões travado a RPE 9: deload de 10% arredondado ao incremento", () => {
        const advice = getProgressionAdvice(
            [
                execution([60, 8, 9]),
                execution([60, 8, 9]),
                execution([60, 8, 9]),
                execution([57.5, 10, 8]),
            ],
            TARGET,
        );

        expect(advice.verdict).toBe("DELOAD");
        expect(advice.suggestedWeight).toBe(55);
        expect(advice.stalledSessions).toBe(3);
    });

    it("deload que arredondaria de volta à carga atual desce um degrau", () => {
        // Degrau de 5 kg (15 → 20): 10% de 20 é 18, que arredonda para 20.
        const advice = getProgressionAdvice(
            [execution([20, 15, 9]), execution([20, 15, 9]), execution([20, 15, 9]), execution([15, 15, 9])],
            15,
        );

        expect(advice.verdict).toBe("DELOAD");
        expect(advice.suggestedWeight).toBe(15);
    });

    it("deload de 1 kg de carga extra vai para zero", () => {
        const advice = getProgressionAdvice(
            [execution([1, 8, 9]), execution([1, 8, 9]), execution([1, 8, 9])],
            TARGET,
        );

        expect(advice.suggestedWeight).toBe(0);
    });

    it("travado sem carga nenhuma: o deload é de reps", () => {
        const advice = getProgressionAdvice(
            [execution([0, 8, 9]), execution([0, 8, 9]), execution([0, 8, 9])],
            TARGET,
        );

        expect(advice.verdict).toBe("DELOAD");
        expect(advice.suggestedWeight).toBe(0);
        expect(advice.suggestedReps).toBe(TARGET - 2);
        expect(advice.reason).not.toContain("recue para");
    });

    it("mesma primeira série mas mais reps no total não é estagnação", () => {
        const advice = getProgressionAdvice(
            [
                execution([90, 12, 9], [90, 13, 9], [90, 14, 9]),
                execution([90, 12, 9], [90, 12, 9], [90, 13, 9]),
                execution([90, 12, 9], [90, 12, 9], [90, 12, 9]),
            ],
            12,
        );

        expect(advice.stalledSessions).toBe(1);
        expect(advice.verdict).not.toBe("DELOAD");
    });

    it("um set a mais com as mesmas reps não quebra a estagnação", () => {
        const advice = getProgressionAdvice(
            [
                execution([60, 8, 9], [60, 8, 9]),
                execution([60, 8, 9]),
                execution([60, 8, 9]),
            ],
            8,
        );

        expect(advice.stalledSessions).toBe(3);
    });

    it("travado mas a RPE 8 não é deload", () => {
        const advice = getProgressionAdvice(
            [execution([60, 8, 8]), execution([60, 8, 8]), execution([60, 8, 8])],
            TARGET,
        );

        expect(advice.verdict).toBe("HOLD");
        expect(advice.stalledSessions).toBe(3);
    });

    it("repete o peso da barra da última execução", () => {
        const advice = getProgressionAdvice([execution([40, 10, 8, 20])], TARGET);

        expect(advice.suggestedEquipmentWeight).toBe(20);
        expect(advice.suggestedWeight).toBe(42.5);
    });
});

describe("advanceAdvice e buildAdviceChain", () => {
    it("depois de NO_HISTORY, o incremento vem da faixa do peso real", () => {
        const first = getProgressionAdvice([], 8);
        const next = advanceAdvice(first, { actualWeight: 50, actualReps: 10, rpe: 8 }, 1);

        expect(next.verdict).toBe("INCREASE");
        expect(next.increment).toBe(2.5);
        expect(next.suggestedWeight).toBe(52.5);
        expect(next.scope).toBe("session");
    });

    it("falhou a RPE 10 abaixo do piso: recua um incremento", () => {
        const first = getProgressionAdvice([execution([60, 8, 8]), execution([57.5, 8, 8])], 8);
        const next = advanceAdvice(first, { actualWeight: 60, actualReps: 6, rpe: 10 }, 1);

        expect(next.verdict).toBe("DELOAD");
        expect(next.suggestedWeight).toBe(57.5);
    });

    it("falhou sem carga: não há o que recuar, repete", () => {
        const first = getProgressionAdvice([execution([0, 8, 8])], 8);
        const next = advanceAdvice(first, { actualWeight: 0, actualReps: 6, rpe: 10 }, 1);

        expect(next.verdict).toBe("REPEAT");
    });

    it("a cadeia tem uma prescrição por set mais a do set ativo", () => {
        const chain = buildAdviceChain([execution([60, 8, 8])], 8, [
            { actualWeight: 60, actualReps: 9, rpe: 8 },
            { actualWeight: 60, actualReps: 10, rpe: 8 },
        ]);

        expect(chain).toHaveLength(3);
        expect(chain[0].scope).toBe("history");
        expect(chain[2].verdict).toBe("INCREASE");
    });
});
