import api from "@/core/api";
import type { SessionCoachMessage } from "@/features/workouts/workout.types.ts";

export const CoachMessageService = {
    listForSession: async (sessionId: number) => {
        const { data } = await api.get<SessionCoachMessage[]>(`/sessions/${sessionId}/coach-messages`);
        return data;
    },
};
