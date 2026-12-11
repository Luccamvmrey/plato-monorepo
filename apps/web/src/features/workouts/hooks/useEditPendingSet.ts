import { useState } from "react";
import { useActiveWorkoutStore } from "@/features/workouts/stores/active-workout.store";
import type { SessionSet, SessionSetPayload } from "@/features/workouts/workout.types";

export type PendingSetPatch = Partial<Pick<SessionSetPayload, "actualWeight" | "actualReps" | "rpe" | "equipmentWeight">>;

/**
 * Corrigir uma série já registrada, com o treino ainda aberto.
 *
 * Só as séries do aparelho são editáveis: a pilha dá a elas id negativo, -(posição + 1)
 * em `pendingSets` (ver `buildExerciseStack`). Id positivo é série que o servidor já
 * gravou, só existente em sessão legada, e essa continua como está.
 */
export const useEditPendingSet = () => {
    const [editing, setEditing] = useState<SessionSet | null>(null);
    const updatePendingSet = useActiveWorkoutStore((s) => s.updatePendingSet);
    const removePendingSet = useActiveWorkoutStore((s) => s.removePendingSet);

    const indexOf = (log: SessionSet) => -log.id - 1;

    return {
        editing,
        isEditable: (log: SessionSet) => log.id < 0,
        open: (log: SessionSet) => setEditing(log),
        close: () => setEditing(null),
        save: (patch: PendingSetPatch) => {
            if (!editing) return;
            updatePendingSet(indexOf(editing), patch);
            setEditing(null);
        },
        remove: () => {
            if (!editing) return;
            removePendingSet(indexOf(editing));
            setEditing(null);
        },
    };
};
