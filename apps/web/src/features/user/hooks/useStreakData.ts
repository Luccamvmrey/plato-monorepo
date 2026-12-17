import { useQuery } from "@tanstack/react-query";
import api from "@/core/api";

export interface WeekDay {
    date: string;
    dayOfWeek: number;
    status: 'trained' | 'rest_used' | 'future' | 'before_start';
}

export interface StreakData {
    currentStreak: number;
    restDaysUsedThisWeek: number;
    weekDays: WeekDay[];
}

/**
 * Conta nova que ainda não treinou não vê "0 dias seguidos": é um placar zerado antes do
 * jogo começar. A sequência aparece no primeiro treino. Quem já treinou e parou continua vendo.
 */
export const isStreakWorthShowing = (streak: StreakData) =>
    streak.currentStreak > 0
    || !streak.weekDays.some((day) => day.status === 'before_start')
    || streak.weekDays.some((day) => day.status === 'trained');

export const useStreakData = () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return useQuery<StreakData>({
        queryKey: ['user-streak', tz],
        queryFn: async () => {
            const response = await api.get('/users/streak', { params: { tz } });
            return response.data;
        },
    });
};
