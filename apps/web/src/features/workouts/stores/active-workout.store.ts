import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { restoreDraftSets } from "@plato/shared";
import type { WorkoutSession, SessionSetPayload, FinishSessionPayload } from "../workout.types";

type ActiveSession = WorkoutSession & {
    pendingSets: SessionSetPayload[];
    exerciseNotes: Record<number, string>;
    exerciseExtraSets: Record<number, number>;
    sessionExerciseOrder: number[] | null;
}

type FinalizationStatus = 'idle' | 'pending' | 'success' | 'error';

interface FinalizationState {
    status: FinalizationStatus;
    sessionId: number | null;
    error: string | null;
    payload: FinishSessionPayload | null;
}

interface ActiveWorkoutState {
    activeSession: ActiveSession | null;
    lastSession: WorkoutSession | null;
    finalization: FinalizationState;
    /** Quando o descanso atual termina. Timestamp, para sobreviver à tela apagada. */
    restEndsAt: number | null;
    /** Duração preferida, em segundos. Ajustar o descanso atual também muda esta. */
    restDuration: number;
    /** Quando a última série foi registrada. É o horário que vale para quem esquece de concluir. */
    lastSetAt: number | null;
}

interface ActiveWorkoutActions {
    setActiveSession: (session: WorkoutSession | null, lastSession?: WorkoutSession | null) => void;
    clearState: () => void;
    addPendingSet: (payload: SessionSetPayload) => void;
    setFinalization: (state: FinalizationState) => void;
    resetFinalization: () => void;
    setExerciseNote: (exerciseId: number, note: string) => void;
    addExtraSet: (exerciseId: number) => void;
    /** O inverso de addExtraSet: a série some do alvo desta sessão, não do plano. */
    skipSet: (exerciseId: number) => void;
    setExerciseOrder: (order: number[]) => void;
    setExerciseWeight: (exerciseId: number, weight: number | null) => void;
    undoLastSet: (exerciseId: number) => void;
    /** Corrige uma série já registrada. `index` é a posição em `pendingSets`. */
    updatePendingSet: (index: number, patch: Partial<Pick<SessionSetPayload, "actualWeight" | "actualReps" | "rpe" | "equipmentWeight">>) => void;
    /** Apaga uma série já registrada e renumera as seguintes do mesmo exercício. */
    removePendingSet: (index: number) => void;
    startRest: () => void;
    adjustRest: (deltaSeconds: number) => void;
    dismissRest: () => void;
}

const DEFAULT_REST_SECONDS = 90;
const MIN_REST_SECONDS = 15;
const MAX_REST_SECONDS = 600;

const IDLE_FINALIZATION: FinalizationState = { status: 'idle', sessionId: null, error: null, payload: null };

export const useActiveWorkoutStore = create<ActiveWorkoutState & ActiveWorkoutActions>()(
    persist(
        (set) => ({
            activeSession: null,
            lastSession: null,
            finalization: IDLE_FINALIZATION,
            restEndsAt: null,
            restDuration: DEFAULT_REST_SECONDS,
            lastSetAt: null,

            // Mesma sessão: o aparelho é a fonte mais recente das séries. Sessão nova para este
            // aparelho (outro celular, navegador limpo): começa do rascunho do servidor, senão o
            // próximo envio de rascunho, vazio, apagaria as séries de lá.
            setActiveSession: (session, lastSession = null) =>
                set((state) => {
                    const current = state.activeSession;
                    const isSameSession = !!session && current?.id === session.id;
                    const serverLastSetAt = session?.lastSetAt ? new Date(session.lastSetAt).getTime() : null;

                    return {
                        activeSession: session
                            ? {
                                ...session,
                                pendingSets: isSameSession && current
                                    ? current.pendingSets
                                    : restoreDraftSets(session.draftSets, session.id),
                                exerciseNotes: isSameSession && current ? current.exerciseNotes : {},
                                exerciseExtraSets: isSameSession && current ? current.exerciseExtraSets : {},
                                sessionExerciseOrder: isSameSession && current ? current.sessionExerciseOrder : null,
                              }
                            : null,
                        lastSession,
                        lastSetAt: isSameSession ? state.lastSetAt : serverLastSetAt,
                    };
                }),

            clearState: () => set({ activeSession: null, lastSession: null, restEndsAt: null, lastSetAt: null }),

            // Uma carga por exercício, no modo simplificado: vale para todas as séries.
            setExerciseWeight: (exerciseId, weight) =>
                set((state) => ({
                    activeSession: state.activeSession
                        ? {
                            ...state.activeSession,
                            pendingSets: state.activeSession.pendingSets.map((pending) =>
                                pending.exerciseId === exerciseId
                                    ? { ...pending, actualWeight: weight }
                                    : pending
                            ),
                          }
                        : state.activeSession,
                })),

            undoLastSet: (exerciseId) =>
                set((state) => {
                    if (!state.activeSession) return state;

                    const { pendingSets } = state.activeSession;
                    const lastIndex = pendingSets.map((pending) => pending.exerciseId).lastIndexOf(exerciseId);

                    if (lastIndex === -1) return state;

                    return {
                        // O descanso era o da série desfeita.
                        restEndsAt: null,
                        activeSession: {
                            ...state.activeSession,
                            pendingSets: pendingSets.filter((_, index) => index !== lastIndex),
                        },
                    };
                }),

            // As séries vivem no aparelho até o fim do treino (o servidor só guarda o
            // rascunho), então corrigir uma é só trocar a linha: o próximo envio de
            // rascunho e a conclusão já levam o valor certo.
            updatePendingSet: (index, patch) =>
                set((state) => {
                    if (!state.activeSession?.pendingSets[index]) return state;

                    return {
                        activeSession: {
                            ...state.activeSession,
                            pendingSets: state.activeSession.pendingSets.map((pending, i) =>
                                i === index ? { ...pending, ...patch } : pending
                            ),
                        },
                    };
                }),

            removePendingSet: (index) =>
                set((state) => {
                    const removed = state.activeSession?.pendingSets[index];
                    if (!state.activeSession || !removed) return state;

                    // setNumber tem que continuar 1..n: a pilha conta séries pela
                    // quantidade, mas o servidor e o histórico leem o número.
                    let next = 0;
                    const pendingSets = state.activeSession.pendingSets
                        .filter((_, i) => i !== index)
                        .map((pending) =>
                            pending.exerciseId === removed.exerciseId
                                ? { ...pending, setNumber: ++next }
                                : pending
                        );

                    return { activeSession: { ...state.activeSession, pendingSets } };
                }),

            startRest: () =>
                set((state) => ({ restEndsAt: Date.now() + state.restDuration * 1000 })),

            adjustRest: (deltaSeconds) =>
                set((state) => ({
                    restDuration: Math.min(
                        MAX_REST_SECONDS,
                        Math.max(MIN_REST_SECONDS, state.restDuration + deltaSeconds)
                    ),
                    restEndsAt: state.restEndsAt === null
                        ? null
                        : state.restEndsAt + deltaSeconds * 1000,
                })),

            dismissRest: () => set({ restEndsAt: null }),

            addPendingSet: (payload) =>
                set((state) => ({
                    lastSetAt: Date.now(),
                    activeSession: state.activeSession
                        ? {
                            ...state.activeSession,
                            pendingSets: [...state.activeSession.pendingSets, payload],
                          }
                        : state.activeSession,
                })),

            setExerciseNote: (exerciseId, note) =>
                set((state) => ({
                    activeSession: state.activeSession
                        ? {
                            ...state.activeSession,
                            exerciseNotes: { ...state.activeSession.exerciseNotes, [exerciseId]: note },
                          }
                        : state.activeSession,
                })),

            addExtraSet: (exerciseId) =>
                set((state) => ({
                    activeSession: state.activeSession
                        ? {
                            ...state.activeSession,
                            exerciseExtraSets: {
                                ...state.activeSession.exerciseExtraSets,
                                [exerciseId]: (state.activeSession.exerciseExtraSets[exerciseId] ?? 0) + 1,
                            },
                          }
                        : state.activeSession,
                })),

            skipSet: (exerciseId) =>
                set((state) => ({
                    activeSession: state.activeSession
                        ? {
                            ...state.activeSession,
                            exerciseExtraSets: {
                                ...state.activeSession.exerciseExtraSets,
                                [exerciseId]: (state.activeSession.exerciseExtraSets[exerciseId] ?? 0) - 1,
                            },
                          }
                        : state.activeSession,
                })),

            setExerciseOrder: (order) =>
                set((state) => ({
                    activeSession: state.activeSession
                        ? { ...state.activeSession, sessionExerciseOrder: order }
                        : state.activeSession,
                })),

            setFinalization: (finalization) => set({ finalization }),

            resetFinalization: () => set({ finalization: IDLE_FINALIZATION }),
        }),
        {
            name: "active-workout-storage",
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({
                activeSession: state.activeSession,
                lastSession: state.lastSession,
                restEndsAt: state.restEndsAt,
                restDuration: state.restDuration,
                lastSetAt: state.lastSetAt,
            }),
        }
    )
)
