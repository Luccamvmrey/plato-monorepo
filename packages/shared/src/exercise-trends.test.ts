import { describe, expect, it } from "vitest";
import { analyzeExerciseTrend, type TrendExecution } from "./exercise-trends";

/** [peso, reps, rpe] por set. Execuções do mais recente para o mais antigo. */
type SetTuple = [number, number, number];

let day = 0;
const exec = (...sets: SetTuple[]): TrendExecution => ({
    completedAt: new Date(Date.UTC(2026, 10, 30 - day++)),
    sets: sets.map(([actualWeight, actualReps, rpe]) => ({ actualWeight, actualReps, rpe, equipmentWeight: null })),
});

describe("analyzeExerciseTrend", () => {
    it("menos de 3 execuções: sem dado suficiente", () => {
        const trend = analyzeExerciseTrend([exec([60, 8, 8]), exec([57.5, 8, 8])]);

        expect(trend.status).toBe("INSUFFICIENT_DATA");
        expect(trend.executions).toBe(2);
    });

    it("três sessões na mesma carga sem ganhar reps: estagnado, e o app vai pedir deload", () => {
        const trend = analyzeExerciseTrend(
            [exec([60, 8, 9]), exec([60, 8, 9]), exec([60, 8, 9]), exec([57.5, 8, 9])],
            { targetReps: 8 },
        );

        expect(trend.status).toBe("STALLED");
        expect(trend.stalledSessions).toBe(3);
        expect(trend.workWeight).toBe(60);
        expect(trend.lastMaxRpe).toBe(9);
        expect(trend.e1rmChangePct).toBeGreaterThan(0);
        expect(trend.advice?.verdict).toBe("DELOAD");
    });

    it("e1RM caiu mais de 5%: regressão, mesmo sem estagnar na carga", () => {
        const trend = analyzeExerciseTrend([exec([50, 8, 9]), exec([55, 8, 8]), exec([60, 8, 8])]);

        expect(trend.status).toBe("REGRESSING");
        expect(trend.e1rmEnd).toBe(64.3);
        expect(trend.e1rmStart).toBe(80);
        expect(trend.e1rmChangePct).toBe(-19.6);
    });

    it("carga subindo: progredindo", () => {
        const trend = analyzeExerciseTrend([exec([62.5, 8, 8]), exec([60, 10, 8]), exec([60, 9, 8])]);

        expect(trend.status).toBe("PROGRESSING");
        expect(trend.stalledSessions).toBe(1);
    });

    it("sem e1RM (carga não externa), o status sai só da estagnação", () => {
        const trend = analyzeExerciseTrend(
            [exec([0, 8, 9]), exec([0, 8, 9]), exec([0, 8, 9])],
            { useE1rm: false },
        );

        expect(trend.e1rmStart).toBeNull();
        expect(trend.e1rmChangePct).toBeNull();
        expect(trend.status).toBe("STALLED");
    });

    it("execução sem série válida não conta", () => {
        const trend = analyzeExerciseTrend([exec([60, 8, 8]), exec(), exec([60, 8, 8]), exec([57.5, 8, 8])]);

        expect(trend.executions).toBe(3);
    });

    it("sem targetReps não há prescrição; com adviceHistory, ela sai desse histórico", () => {
        const history = [exec([60, 10, 8]), exec([57.5, 10, 8]), exec([55, 10, 8])];

        expect(analyzeExerciseTrend(history).advice).toBeNull();
        expect(analyzeExerciseTrend(history, { targetReps: 8 }).advice?.verdict).toBe("INCREASE");
        expect(analyzeExerciseTrend(history, { targetReps: 8, adviceHistory: [] }).advice?.verdict).toBe("NO_HISTORY");
    });
});
