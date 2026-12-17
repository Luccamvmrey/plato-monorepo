import { describe, expect, it } from "vitest";
import { rewardForSet } from "./set-reward";

const s = (actualWeight: number | null, actualReps: number, equipmentWeight: number | null = null) =>
    ({ actualWeight, actualReps, equipmentWeight });

describe("rewardForSet", () => {
    it("mais reps com a mesma carga", () => {
        expect(rewardForSet({ set: s(60, 11), previousSet: s(60, 9), isExternalLoad: true }))
            .toEqual({ kind: "more_reps", delta: 2 });
    });

    it("mais carga sem perder reps", () => {
        expect(rewardForSet({ set: s(62.5, 10), previousSet: s(60, 10), isExternalLoad: true }))
            .toEqual({ kind: "more_load", delta: 2.5 });
    });

    it("mais carga com menos reps não é festa", () => {
        expect(rewardForSet({ set: s(62.5, 8), previousSet: s(60, 10), isExternalLoad: true })).toBeNull();
    });

    it("repetir o de sempre não é festa", () => {
        expect(rewardForSet({ set: s(60, 10), previousSet: s(60, 10), isExternalLoad: true })).toBeNull();
    });

    it("sem treino anterior e sem recorde, nada", () => {
        expect(rewardForSet({ set: s(60, 10), isExternalLoad: true })).toBeNull();
    });

    it("recorde de carga vence a comparação com o último treino", () => {
        expect(rewardForSet({ set: s(70, 6), previousSet: s(60, 10), recordLoad: 67.5, isExternalLoad: true }))
            .toEqual({ kind: "record", load: 70 });
    });

    it("a barra conta na carga, como no servidor", () => {
        expect(rewardForSet({ set: s(50, 5, 20), recordLoad: 67.5, isExternalLoad: true }))
            .toEqual({ kind: "record", load: 70 });
    });

    it("o recorde só conta uma vez na sessão: a segunda série igual não comemora de novo", () => {
        expect(rewardForSet({
            set: s(70, 5), earlierSetsThisSession: [s(70, 6)], recordLoad: 67.5, isExternalLoad: true,
        })).toBeNull();
    });

    it("sem carga externa, não há recorde aqui (o servidor usa o peso corporal)", () => {
        expect(rewardForSet({ set: s(20, 8), recordLoad: 10, previousSet: s(20, 6), isExternalLoad: false }))
            .toEqual({ kind: "more_reps", delta: 2 });
    });

    it("peso corporal puro: compara só reps", () => {
        expect(rewardForSet({ set: s(null, 12), previousSet: s(null, 10), isExternalLoad: false }))
            .toEqual({ kind: "more_reps", delta: 2 });
    });

    it("diferença de arredondamento não vira mais carga", () => {
        expect(rewardForSet({ set: s(60.2, 10), previousSet: s(60, 10), isExternalLoad: true })).toBeNull();
    });
});
