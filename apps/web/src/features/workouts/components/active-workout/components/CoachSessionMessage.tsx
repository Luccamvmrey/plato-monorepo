import { MessageSquareText } from "lucide-react";
import { useSessionCoachMessages } from "@/features/workouts/hooks/useSessionCoachMessages.ts";

/**
 * Recado geral do coach para este treino (o de exercício fica no card dele). Some
 * sozinho quando a sessão é concluída: o servidor só devolve o que ainda não foi entregue.
 */
export const CoachSessionMessage = ({ sessionId }: { sessionId: number }) => {
    const message = useSessionCoachMessages(sessionId).find((item) => item.exerciseId === null);

    if (!message) return null;

    return (
        <section className="flex gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <MessageSquareText className="size-4 shrink-0 mt-0.5 text-muted-foreground" />
            <div className="flex flex-col gap-0.5 min-w-0">
                <p className="text-[13px] font-medium text-muted-foreground">Recado do coach</p>
                <p className="text-[14px] whitespace-pre-line">{message.content}</p>
            </div>
        </section>
    );
};
