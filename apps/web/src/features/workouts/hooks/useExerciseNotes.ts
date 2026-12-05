import { useMemo, useState } from "react";
import { dedupeObservations } from "@plato/shared";
import { formatDateShort } from "@/core/utils/formatters.ts";
import type { ExerciseHistoryMap } from "@/features/workouts/workout.types.ts";
import { useSessionCoachMessages } from "./useSessionCoachMessages.ts";

/** Quantos comentários antigos a sheet mostra: o recente é o que muda a série de hoje. */
const PAST_COMMENTS_SHOWN = 3;

export interface PastComment {
    date: string;
    text: string;
}

/**
 * O que há para ler sobre o exercício durante a série: o recado do coach para hoje, a
 * observação do plano e o que a pessoa anotou nas últimas vezes. A linha do card mostra
 * só o mais importante; o resto fica na sheet.
 */
export const useExerciseNotes = (
    sessionId: number,
    exerciseId: number,
    observation: string | null,
    history?: ExerciseHistoryMap,
) => {
    const [isOpen, setIsOpen] = useState(false);
    const messages = useSessionCoachMessages(sessionId);

    const coachMessage = messages.find((message) => message.exerciseId === exerciseId)?.content ?? null;
    const planObservation = observation?.trim() || null;

    const pastComments = useMemo<PastComment[]>(
        () => (history?.[exerciseId] ?? []).flatMap((execution) =>
            dedupeObservations(execution.sets.map((set) => set.userObservation))
                .map((text) => ({ date: formatDateShort(execution.completedAt), text })),
        ).slice(0, PAST_COMMENTS_SHOWN),
        [history, exerciseId],
    );

    // A prioridade é a do que muda a série de hoje: recado > plano > anotação antiga.
    const preview = coachMessage ?? planObservation ?? (pastComments[0] ? `${pastComments[0].date}: ${pastComments[0].text}` : null);
    const total = Number(!!coachMessage) + Number(!!planObservation) + pastComments.length;

    return {
        hasNotes: total > 0,
        preview,
        isCoachMessage: !!coachMessage,
        moreCount: Math.max(0, total - 1),
        coachMessage,
        planObservation,
        pastComments,
        isOpen,
        open: () => setIsOpen(true),
        close: () => setIsOpen(false),
    };
};
