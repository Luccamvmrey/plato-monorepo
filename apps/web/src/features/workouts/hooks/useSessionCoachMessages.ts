import { useQuery } from "@tanstack/react-query";
import { CoachMessageService } from "@/features/workouts/services/workout-session/coach-message.service.ts";

/**
 * Recados do coach para a sessão. Um fetch só, compartilhado pelo aviso geral e pelos
 * cards de exercício via cache do React Query. Sem staleTime longo: o coach pode deixar
 * um recado com a sessão aberta, e voltar ao app deve trazê-lo.
 */
export const useSessionCoachMessages = (sessionId?: number) => {
    const { data } = useQuery({
        queryKey: ["session-coach-messages", sessionId],
        queryFn: () => CoachMessageService.listForSession(sessionId!),
        enabled: !!sessionId,
    });

    return data ?? [];
};
