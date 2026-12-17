import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { rewardForSet, type SetReward } from "@plato/shared";
import { PersonalRecordService } from "@/features/workouts/services/personal-record.service";
import type { EnrichedExerciseRecord, ExerciseHistoryMap, SessionSet } from "@/features/workouts/workout.types";

/** Curto e duplo: diferente do toque de 15 ms das ações e da vibração longa do descanso. */
const REWARD_VIBRATION = [12, 60, 24];
/** O bastante para ler de relance entre uma série e o descanso, sem virar mobília. */
const REWARD_VISIBLE_MS = 5000;

export interface SetRewardState {
    reward: SetReward;
    /** Conquistada agora, nesta tela: só ela anima. As que já estavam lá aparecem quietas. */
    isFresh: boolean;
}

/** Recorde de carga do servidor. Mesma chave da análise do exercício: uma busca serve às duas. */
const useRecordLoad = (exerciseId: number | undefined) => {
    const { data } = useQuery({
        queryKey: ["records", exerciseId],
        queryFn: () => PersonalRecordService.getByExerciseId(exerciseId!),
        enabled: exerciseId !== undefined,
        staleTime: 5 * 60_000,
    });
    return data?.find((r) => r.type === "WEIGHT")?.value ?? null;
};

/** O que cada série superou do último treino e do recorde, por id da série. */
const computeRewards = (
    record: EnrichedExerciseRecord,
    history: ExerciseHistoryMap | undefined,
    recordLoad: number | null,
) => {
    const previous = history?.[record.exerciseId]?.[0];
    const byLogId = new Map<number, SetReward>();
    record.logs.forEach((log, index) => {
        const reward = rewardForSet({
            set: log,
            previousSet: previous?.sets.find((s) => s.setNumber === log.setNumber),
            earlierSetsThisSession: record.logs.slice(0, index),
            recordLoad,
            isExternalLoad: record.exercise.loadType === "EXTERNAL",
        });
        if (reward) byLogId.set(log.id, reward);
    });
    return byLogId;
};

/**
 * Os selos das séries de um exercício. Derivado, nunca gravado: na recarga o mesmo
 * cálculo dá o mesmo selo, só sem a animação.
 */
export const useSetRewards = (record: EnrichedExerciseRecord, history?: ExerciseHistoryMap) => {
    const recordLoad = useRecordLoad(record.exerciseId);
    const rewards = useMemo(() => computeRewards(record, history, recordLoad), [record, history, recordLoad]);

    // As séries que já existiam quando o card montou (recarga, voltar de outra tela)
    // não comemoram de novo.
    const seenAtMount = useRef<Set<number> | null>(null);
    if (seenAtMount.current === null) seenAtMount.current = new Set(record.logs.map((l) => l.id));

    const isNew = (logId: number) => !seenAtMount.current!.has(logId);

    return {
        isNew,
        rewardFor: (logId: number): SetRewardState | undefined => {
            const reward = rewards.get(logId);
            return reward ? { reward, isFresh: isNew(logId) } : undefined;
        },
    };
};

/**
 * Ordem de chegada de uma série. As do aparelho têm id negativo, −(posição + 1) em
 * `pendingSets`: quanto mais negativo, mais nova, e todas vêm depois das que o servidor
 * já gravou (id positivo, sessão legada).
 */
const arrivedAfter = (a: number, b: number) => {
    if (a < 0 !== b < 0) return a < 0;
    return a < 0 ? a < b : a > b;
};

export interface LatestSetReward {
    logId: number;
    exerciseName: string;
    reward: SetReward;
}

/**
 * A série que acabou de ser confirmada, se superou algo, por alguns segundos. Vive na
 * página e não no card: ao confirmar a última série de um exercício, ou num bi-set, a
 * pilha já passa para o próximo e a linha da série some da tela. A barra flutuante
 * fica, e é para ela que a pessoa olha no descanso.
 */
export const useLatestSetReward = (exerciseStack: EnrichedExerciseRecord[], history?: ExerciseHistoryMap) => {
    const latest = useMemo(() => {
        let best: { log: SessionSet; record: EnrichedExerciseRecord } | null = null;
        for (const record of exerciseStack) {
            for (const log of record.logs) {
                if (!best || arrivedAfter(log.id, best.log.id)) best = { log, record };
            }
        }
        return best;
    }, [exerciseStack]);

    const recordLoad = useRecordLoad(latest?.record.exerciseId);

    // A última série que já existia quando a sessão chegou: até ela, tudo é passado.
    // Apagar uma série e registrar outra no lugar pode não comemorar; raro e inofensivo.
    const baseline = useRef<number | null>(null);
    // 0 = nenhuma: qualquer série depois dela é nova (positiva ou do aparelho).
    if (baseline.current === null && exerciseStack.length > 0) baseline.current = latest?.log.id ?? 0;

    const reward = useMemo(() => {
        if (!latest || baseline.current === null) return null;
        if (latest.log.id === baseline.current || !arrivedAfter(latest.log.id, baseline.current)) return null;
        const found = computeRewards(latest.record, history, recordLoad).get(latest.log.id);
        return found ? { logId: latest.log.id, exerciseName: latest.record.exercise.name, reward: found } : null;
    }, [latest, history, recordLoad]);

    const [hiddenLogId, setHiddenLogId] = useState<number | null>(null);

    useEffect(() => {
        if (!reward) return;
        navigator.vibrate?.(REWARD_VIBRATION);
        const timer = setTimeout(() => setHiddenLogId(reward.logId), REWARD_VISIBLE_MS);
        return () => clearTimeout(timer);
        // Só a chegada de uma série nova dispara; o objeto muda a cada render da pilha.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reward?.logId]);

    return reward && reward.logId !== hiddenLogId ? reward : null;
};
