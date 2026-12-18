import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/auth.store.ts";
import { WorkoutSessionService } from "@/features/workouts/services/workout-session/workout-session.service";
import { TOURS, type TourId, type TourStep } from "./tour-steps";
import { markTourDone, readTourStatus } from "./tour-storage";

/** Espera a entrada animada da tela assentar antes de apontar para os elementos. */
const SETTLE_MS = 700;

export const findTourTarget = (target: string) =>
    document.querySelector<HTMLElement>(`[data-tour="${target}"]`);

/**
 * Abre o tour uma vez por conta e aparelho, para quem ainda não concluiu nenhum treino.
 * Quem já treina não vê nada, a menos que peça para rever no Perfil.
 */
export const useTour = (id: TourId, isScreenReady: boolean) => {
    const userId = useAuthStore((state) => state.user?.id);
    const [steps, setSteps] = useState<TourStep[]>([]);
    const [index, setIndex] = useState(0);

    const { data: hasTrained } = useQuery({
        queryKey: ["sessions"],
        queryFn: () => WorkoutSessionService.getByUserId(),
        select: (sessions) => sessions.some((session) => session.completedAt !== null),
    });

    useEffect(() => {
        if (!isScreenReady || hasTrained === undefined) return;

        const status = readTourStatus(id, userId);
        if (status === "done" || (hasTrained && status !== "replay")) return;

        const timer = setTimeout(() => {
            setIndex(0);
            setSteps(TOURS[id].filter((step) => !step.target || findTourTarget(step.target)));
        }, SETTLE_MS);

        return () => clearTimeout(timer);
    }, [id, userId, isScreenReady, hasTrained]);

    const close = () => {
        markTourDone(id, userId);
        setSteps([]);
    };

    const isLast = index >= steps.length - 1;

    return {
        step: steps[index] as TourStep | undefined,
        position: index + 1,
        total: steps.length,
        isLast,
        next: () => (isLast ? close() : setIndex(index + 1)),
        back: () => setIndex(Math.max(0, index - 1)),
        close,
    };
};
