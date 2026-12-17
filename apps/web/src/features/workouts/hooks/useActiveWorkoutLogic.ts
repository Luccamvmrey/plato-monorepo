import { useLocation, useParams } from "wouter";
import { useState, useMemo } from "react";
import { useWorkoutSession } from "./useWorkoutSession";
import { useWorkouts } from "./useWorkouts";
import { useExerciseStack } from "./useExerciseStack";
import { useExerciseHistory } from "./useExerciseHistory";
import { useActiveWorkoutStore } from "@/features/workouts/stores/active-workout.store";
import { useWakeLock } from "@/core/hooks/useWakeLock";
import { useActiveJam } from "@/features/jam/hooks/useActiveJam";

export const useActiveWorkoutLogic = () => {
    const navigate = useLocation()[1];
    const { id } = useParams();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isCancelOpen, setIsCancelOpen] = useState(false);

    const {
        findActiveSessionQuery,
        finishSession,
        deleteSessionMutation,
    } = useWorkoutSession();
    const { data: sessionData, isLoading: isLoadingSession } = findActiveSessionQuery;
    const activeSession = sessionData?.activeSession;
    const lastSession = sessionData?.lastSession;

    // O treino pode durar uma hora com o celular na mão e sem toque na tela.
    useWakeLock(!!activeSession);

    const lastWeights = useMemo(() => {
        const weights: Record<number, number> = {};

        for (const set of lastSession?.sessionSet ?? []) {
            if (set.actualWeight !== null) {
                weights[set.exerciseId] = Math.max(weights[set.exerciseId] ?? 0, set.actualWeight);
            }
        }

        return weights;
    }, [lastSession]);

    const { workoutByIdQuery } = useWorkouts(id);
    const { data: workout, isLoading: isLoadingWorkout } = workoutByIdQuery;

    // Um fetch de histórico por sessão, não um por exercício — é o que alimenta a
    // prescrição de carga de cada card. Escopado à SESSÃO e não ao treino, para o
    // exercício adicionado fora do plano também ter carga de referência.
    const { data: exerciseHistory } = useExerciseHistory(activeSession?.id);

    const pendingSets = useActiveWorkoutStore((s) => s.activeSession?.pendingSets);
    const sessionExerciseOrder = useActiveWorkoutStore((s) => s.activeSession?.sessionExerciseOrder ?? null);
    const exerciseExtraSets = useActiveWorkoutStore((s) => s.activeSession?.exerciseExtraSets);
    const setExerciseOrder = useActiveWorkoutStore((s) => s.setExerciseOrder);
    const addExtraSet = useActiveWorkoutStore((s) => s.addExtraSet);

    const { exerciseStack } = useExerciseStack(
        workout,
        activeSession || undefined,
        pendingSets,
        sessionExerciseOrder,
        exerciseExtraSets,
    );

    // Sem jam, `activeJam.isActive` é falso e a tela fica como sempre foi.
    const activeJam = useActiveJam(activeSession, exerciseStack);

    // "Não sobrou nada a fazer", e não "está tudo COMPLETED": um exercício trocado ou
    // pulado está RESOLVIDO — o usuário decidiu sobre ele. Exigir COMPLETED de todos
    // fazia o botão de finalizar parecer desabilitado para sempre depois de uma troca.
    // Escrito pela negativa para não precisar de manutenção a cada status novo.
    const isAllCompleted = useMemo(() => {
        if (!exerciseStack.length) return false;
        return !exerciseStack.some(ex => ex.status === "ACTIVE" || ex.status === "PENDING");
    }, [exerciseStack]);

    // O que falta, para o diálogo de finalizar dizer "faltam 2 séries" em vez de um
    // "exercícios pendentes" genérico. Pulado não conta: a pessoa já decidiu sobre ele.
    const remainingSets = useMemo(() => exerciseStack
        .filter(ex => (ex.status === "ACTIVE" || ex.status === "PENDING") && !ex.skipped)
        .reduce((total, ex) => total + Math.max(0, ex.effectiveTargetSets - ex.logs.length), 0),
    [exerciseStack]);

    const handleFinishClick = () => {
        if (isAllCompleted) {
            handleFinishConfirm();
        } else {
            setIsConfirmOpen(true);
        }
    };

    const handleFinishConfirm = () => {
        if (!activeSession) return;
        void finishSession();
        setIsConfirmOpen(false);
    };

    const handleCancelConfirm = () => {
        if (!activeSession) return;
        deleteSessionMutation.mutate(activeSession.id);
        setIsCancelOpen(false);
    };

    const isLoading = isLoadingSession || (!!id && isLoadingWorkout);

    const cancelError = deleteSessionMutation.isError
        ? "Algo deu errado ao cancelar a sessão. Tente novamente."
        : null;

    return {
        id,
        navigate,
        activeSession,
        exerciseHistory,
        lastWeights,
        workout,
        exerciseStack,
        isLoading,
        isConfirmOpen,
        setIsConfirmOpen,
        isCancelOpen,
        setIsCancelOpen,
        handleFinishClick,
        handleFinishConfirm,
        handleCancelConfirm,
        cancelError,
        isCancelPending: deleteSessionMutation.isPending,
        isAllCompleted,
        remainingSets,
        setExerciseOrder,
        addExtraSet,
        activeJam,
    };
};
