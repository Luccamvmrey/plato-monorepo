import { useState } from "react";
import { useActiveWorkoutStore } from "@/features/workouts/stores/active-workout.store";
import { useSessionExercises } from "@/features/workouts/hooks/useSessionExercises";
import type { EnrichedExerciseRecord, Exercise } from "@/features/workouts/workout.types";

/** Trocar e pular o exercício, ou só uma série dele, nos dois modos de registro. */
export const useSessionPlanActions = (record: EnrichedExerciseRecord, sessionId: number) => {
    const { substituteExerciseMutation, skipExerciseMutation } = useSessionExercises(sessionId);
    const [alternativesOpen, setAlternativesOpen] = useState(false);
    const skipSet = useActiveWorkoutStore((s) => s.skipSet);

    // Trocar e pular só existem com snapshot: em sessão legada não há SessionExercise
    // para referenciar no servidor, e a alternativa seria inventar um id.
    const canChangePlan = record.sessionExerciseId !== null;

    const handleSubstitute = (exercise: Exercise) => {
        if (!record.sessionExerciseId) return;

        substituteExerciseMutation.mutate(
            { sessionExerciseId: record.sessionExerciseId, exerciseId: exercise.id },
            { onSuccess: () => setAlternativesOpen(false) }
        );
    };

    const handleSkip = () => {
        if (!record.sessionExerciseId) return;

        skipExerciseMutation.mutate({ sessionExerciseId: record.sessionExerciseId, skipped: true });
    };

    // "Hoje só dá para fazer 2": tira a série do alvo desta sessão, no aparelho, como o
    // "+ série" faz ao contrário. Fica com uma série feita no mínimo, senão é pular o
    // exercício. O plano não muda, e o "+ série" do card concluído desfaz.
    const canSkipSet = record.logs.length > 0 && record.logs.length < record.effectiveTargetSets;
    const handleSkipSet = () => {
        if (!canSkipSet) return;
        navigator.vibrate?.(15);
        skipSet(record.exerciseId);
    };

    return {
        canChangePlan,
        canSkipSet,
        handleSkipSet,
        alternativesOpen,
        openAlternatives: () => setAlternativesOpen(true),
        closeAlternatives: () => setAlternativesOpen(false),
        handleSubstitute,
        handleSkip,
        isChangingPlan: substituteExerciseMutation.isPending || skipExerciseMutation.isPending,
    };
};
