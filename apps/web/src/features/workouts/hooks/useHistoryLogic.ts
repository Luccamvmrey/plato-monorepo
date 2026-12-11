import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WorkoutSessionService } from "@/features/workouts/services/workout-session/workout-session.service";
import { useWorkouts } from "@/features/workouts/hooks/useWorkouts";
import { useLocation } from "wouter";
import type { WorkoutSession } from "../workout.types";
import { externalLoad, setVolume } from "@plato/shared";
import { buildTrainingCalendar, groupSessionsByMonth } from "../utils/history-summary";

const computeSessionPrs = (sessions: WorkoutSession[]): Map<number, Set<number>> => {
    const result = new Map<number, Set<number>>();

    const completed = sessions
        .filter(s => s.completedAt)
        .sort((a, b) => new Date(a.completedAt!).getTime() - new Date(b.completedAt!).getTime());

    const runningBestWeight: Record<number, number> = {};
    const runningBestVolume: Record<number, number> = {};

    for (const session of completed) {
        const prExercises = new Set<number>();
        const sessionBestWeight: Record<number, number> = {};
        const sessionTotalVolume: Record<number, number> = {};

        for (const set of session.sessionSet) {
            // Mesma regra do servidor: série marcada não conta para recorde.
            if (set.excludedFromRecords) continue;

            const exId = set.exerciseId;
            // externalLoad/setVolume incluem o peso da barra; antes esta era a única
            // tela do frontend que o ignorava.
            sessionBestWeight[exId] = Math.max(sessionBestWeight[exId] ?? 0, externalLoad(set));
            sessionTotalVolume[exId] = (sessionTotalVolume[exId] ?? 0) + setVolume(set);
        }

        for (const exId of Object.keys(sessionBestWeight).map(Number)) {
            const prevWeight = runningBestWeight[exId] ?? 0;
            const prevVolume = runningBestVolume[exId] ?? 0;
            if (sessionBestWeight[exId] > prevWeight || sessionTotalVolume[exId] > prevVolume) {
                prExercises.add(exId);
            }
            runningBestWeight[exId] = Math.max(prevWeight, sessionBestWeight[exId]);
            runningBestVolume[exId] = Math.max(prevVolume, sessionTotalVolume[exId]);
        }

        result.set(session.id, prExercises);
    }

    return result;
};

export const useHistoryLogic = () => {
    const [, navigate] = useLocation();
    const [selectedFilter, setSelectedFilter] = useState<string>("all");

    const { data: sessions, isLoading: sessionsLoading } = useQuery({
        queryKey: ["sessions"],
        queryFn: () => WorkoutSessionService.getByUserId()
    });

    const { userWorkoutsQuery } = useWorkouts();
    const { data: workouts } = userWorkoutsQuery;

    const isLoading = sessionsLoading;

    // O treino aberto fica fora: as séries dele ainda estão no aparelho, então o card
    // dizia "0 sets", e a volta para ele já é a cápsula acima da NavBar.
    const filteredSessions = useMemo(() => sessions?.filter(session => {
        if (!session.completedAt) return false;
        if (selectedFilter === "all") {
            return session.workout?.isActive !== false;
        }
        return session.workoutId === Number(selectedFilter);
    }), [sessions, selectedFilter]);

    const sessionPrMap = useMemo(() => computeSessionPrs(sessions ?? []), [sessions]);

    const months = useMemo(() => groupSessionsByMonth(filteredSessions ?? []), [filteredSessions]);
    const calendar = useMemo(() => buildTrainingCalendar(filteredSessions ?? [], new Date()), [filteredSessions]);

    return {
        months,
        calendar,
        selectedFilter,
        setSelectedFilter,
        sessions,
        workouts,
        isLoading,
        filteredSessions,
        sessionPrMap,
        navigate
    };
};
