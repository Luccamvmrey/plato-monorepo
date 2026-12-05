import { describe, expect, it } from "vitest";
import { summarizeExecutedVolume, type ExecutedSession } from "./executed-volume";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const ago = (ms: number) => new Date(NOW - ms);

/** Sessão com N séries por grupo: `{ CHEST: 3 }`. */
const session = (
    completedAt: Date,
    sets: Record<string, number>,
    options: { trackingMode?: string; excluded?: boolean } = {},
): ExecutedSession => ({
    completedAt,
    trackingMode: options.trackingMode ?? "FULL",
    sets: Object.entries(sets).flatMap(([targetMuscle, count]) =>
        Array.from({ length: count }, () => ({ targetMuscle, excludedFromRecords: options.excluded ?? false })),
    ),
});

const muscle = (summary: ReturnType<typeof summarizeExecutedVolume>, name: string) =>
    summary.muscles.find((m) => m.muscle === name);

describe("summarizeExecutedVolume", () => {
    it("soma séries dos últimos 7 dias e das últimas 72h por grupo", () => {
        const summary = summarizeExecutedVolume(
            [session(ago(1 * DAY), { CHEST: 3, BACK: 2 }), session(ago(5 * DAY), { CHEST: 2 })],
            { now: NOW },
        );

        expect(muscle(summary, "CHEST")).toMatchObject({ setsLast7d: 5, sessionsLast7d: 2, setsLast72h: 3 });
        expect(muscle(summary, "BACK")).toMatchObject({ setsLast7d: 2, sessionsLast7d: 1, setsLast72h: 2 });
        expect(summary.sessionsLast7d).toBe(2);
    });

    it("média das 4 semanas anteriores aos últimos 7 dias", () => {
        const summary = summarizeExecutedVolume(
            [session(ago(10 * DAY), { CHEST: 4 }), session(ago(20 * DAY), { CHEST: 4 })],
            { now: NOW, historyStart: ago(60 * DAY) },
        );

        expect(summary.weeksBefore).toBe(4);
        expect(muscle(summary, "CHEST")).toMatchObject({ setsLast7d: 0, weeklyAvgBefore: 2 });
        expect(summary.sessionsPerWeekBefore).toBe(0.5);
    });

    it("quem começou há pouco tem a média dividida só pelas semanas que existiam", () => {
        const summary = summarizeExecutedVolume(
            [session(ago(10 * DAY), { CHEST: 4 })],
            { now: NOW, historyStart: ago(14 * DAY) },
        );

        expect(summary.weeksBefore).toBe(1);
        expect(muscle(summary, "CHEST")?.weeklyAvgBefore).toBe(4);
        expect(summary.sessionsPerWeekBefore).toBe(1);
    });

    it("menos de uma semana de histórico antes da janela: média null, não zero", () => {
        const summary = summarizeExecutedVolume(
            [session(ago(2 * DAY), { CHEST: 3 })],
            { now: NOW, historyStart: ago(10 * DAY) },
        );

        expect(summary.weeksBefore).toBe(0.4);
        expect(muscle(summary, "CHEST")?.weeklyAvgBefore).toBeNull();
        expect(summary.sessionsPerWeekBefore).toBeNull();
    });

    it("sem historyStart assume as 4 semanas inteiras", () => {
        expect(summarizeExecutedVolume([], { now: NOW }).weeksBefore).toBe(4);
    });

    it("série excluída de sessão completa não conta; de sessão simples, conta", () => {
        const summary = summarizeExecutedVolume(
            [
                session(ago(1 * DAY), { CHEST: 2 }, { excluded: true }),
                session(ago(2 * DAY), { BACK: 3 }, { trackingMode: "SIMPLE", excluded: true }),
            ],
            { now: NOW },
        );

        expect(muscle(summary, "CHEST")).toBeUndefined();
        expect(muscle(summary, "BACK")?.setsLast7d).toBe(3);
        // A sessão em si aconteceu, mesmo que nenhuma série dela conte.
        expect(summary.sessionsLast7d).toBe(2);
    });

    it("grupo do plano que não foi treinado aparece zerado, depois dos treinados", () => {
        const summary = summarizeExecutedVolume(
            [session(ago(1 * DAY), { CHEST: 3 })],
            { now: NOW, plannedMuscles: ["GLUTES", "CHEST"] },
        );

        expect(summary.muscles.map((m) => m.muscle)).toEqual(["CHEST", "GLUTES"]);
        expect(muscle(summary, "GLUTES")).toMatchObject({ setsLast7d: 0, sessionsLast7d: 0, setsLast72h: 0 });
    });

    it("exatamente 7 dias atrás já é semana anterior; fora das 5 semanas e no futuro, ignorado", () => {
        const summary = summarizeExecutedVolume(
            [
                session(ago(7 * DAY), { CHEST: 1 }),
                session(ago(40 * DAY), { CHEST: 10 }),
                session(new Date(NOW + DAY), { CHEST: 10 }),
            ],
            { now: NOW, historyStart: ago(100 * DAY) },
        );

        expect(muscle(summary, "CHEST")).toMatchObject({ setsLast7d: 0, weeklyAvgBefore: 0.3 });
        expect(summary.sessionsLast7d).toBe(0);
    });

    it("72h é estrito: 73 horas atrás está na semana, mas não na recuperação", () => {
        const summary = summarizeExecutedVolume([session(ago(73 * HOUR), { QUADS: 4 })], { now: NOW });

        expect(muscle(summary, "QUADS")).toMatchObject({ setsLast7d: 4, setsLast72h: 0 });
    });
});
