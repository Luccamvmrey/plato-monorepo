import { describe, expect, it } from "vitest";
import { summarizeSkips, summarizeWeighIns } from "./adherence";

describe("summarizeSkips", () => {
    const entry = (exerciseId: number, skipped: boolean) => ({ exerciseId, name: `ex${exerciseId}`, skipped });

    it("taxa por exercício, do mais pulado para o menos, sem os nunca pulados", () => {
        const rates = summarizeSkips([
            entry(1, true), entry(1, true), entry(1, false),
            entry(2, true), entry(2, false), entry(2, false), entry(2, false),
            entry(3, false), entry(3, false),
        ]);

        expect(rates.map((r) => [r.exerciseId, r.skipped, r.prescribed, r.skipRate])).toEqual([
            [1, 2, 3, 0.67],
            [2, 1, 4, 0.25],
        ]);
    });

    it("um pulo em uma prescrição aparece, com a amostra", () => {
        expect(summarizeSkips([entry(1, true)])).toMatchObject([{ exerciseId: 1, prescribed: 1, skipRate: 1 }]);
    });
});

describe("summarizeWeighIns", () => {
    const now = Date.UTC(2026, 11, 5);
    const daysAgo = (d: number) => new Date(now - d * 86_400_000);

    it("conta a janela e a última pesagem", () => {
        const summary = summarizeWeighIns([daysAgo(9), daysAgo(2), daysAgo(40)], { now });

        expect(summary.daysSinceLastWeighIn).toBe(2);
        expect(summary.weighInsInWindow).toBe(2);
        expect(summary.perWeek).toBe(0.5);
    });

    it("pesagem de hoje gravada ao meio-dia não dá dia negativo", () => {
        expect(summarizeWeighIns([new Date(now + 12 * 3_600_000)], { now }).daysSinceLastWeighIn).toBe(0);
    });

    it("sem pesagem", () => {
        expect(summarizeWeighIns([], { now })).toMatchObject({ lastWeighInAt: null, daysSinceLastWeighIn: null, weighInsInWindow: 0 });
    });
});
