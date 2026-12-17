import { externalLoad } from "./volume";

/** O mínimo de uma série para compará-la: serve à série da sessão e à do histórico. */
export interface RewardSet {
    actualReps: number;
    actualWeight: number | null;
    equipmentWeight: number | null;
}

export type SetReward =
    | { kind: "record"; load: number }
    | { kind: "more_reps"; delta: number }
    | { kind: "more_load"; delta: number };

/** Meia anilha de 0,5 kg: diferença menor que isso é arredondamento, não progresso. */
const LOAD_EPSILON = 0.25;

interface RewardInput {
    set: RewardSet;
    /** A mesma série (mesmo número) no último treino deste exercício, se houver. */
    previousSet?: RewardSet | null;
    /** Séries anteriores desta mesma sessão: um recorde só conta uma vez por carga. */
    earlierSetsThisSession?: RewardSet[];
    /** Recorde de carga (WEIGHT) do servidor. Null: ainda não há recorde para bater. */
    recordLoad?: number | null;
    /**
     * Só carga externa tem recorde comparável aqui: nos outros tipos o servidor soma ou
     * subtrai o peso corporal, que esta conta não tem.
     */
    isExternalLoad: boolean;
}

/**
 * O que a série acabou de conquistar, para a tela comemorar na hora: recorde de carga
 * (a mesma régua do resumo), mais reps com a mesma carga ou mais carga sem perder reps
 * em relação à mesma série do último treino. Null quando não há o que comemorar:
 * repetir o de sempre não ganha festa, senão a festa não vale nada.
 */
export const rewardForSet = ({
    set,
    previousSet,
    earlierSetsThisSession = [],
    recordLoad,
    isExternalLoad,
}: RewardInput): SetReward | null => {
    const load = externalLoad(set);

    if (isExternalLoad && recordLoad != null && set.actualWeight != null) {
        const bestSoFar = Math.max(recordLoad, ...earlierSetsThisSession.map(externalLoad));
        if (load > bestSoFar + LOAD_EPSILON) return { kind: "record", load };
    }

    if (!previousSet) return null;

    const previousLoad = externalLoad(previousSet);
    const sameLoad = Math.abs(load - previousLoad) <= LOAD_EPSILON;

    if (sameLoad && set.actualReps > previousSet.actualReps) {
        return { kind: "more_reps", delta: set.actualReps - previousSet.actualReps };
    }

    if (load > previousLoad + LOAD_EPSILON && set.actualReps >= previousSet.actualReps) {
        return { kind: "more_load", delta: Math.round((load - previousLoad) * 100) / 100 };
    }

    return null;
};
