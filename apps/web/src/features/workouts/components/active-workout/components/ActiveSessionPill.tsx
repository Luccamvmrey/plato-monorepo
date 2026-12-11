import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { ChevronRight } from "lucide-react";
import { path } from "@/core/constants/path.ts";
import { formatTime } from "@/core/utils/time.ts";
import { useWorkoutTimer } from "@/features/workouts/hooks/useWorkoutTimer.ts";
import type { WorkoutSession } from "@/features/workouts/workout.types.ts";

type ActiveSessionPillProps = {
    session: WorkoutSession;
};

/**
 * Atalho de volta para o treino aberto, no meio da tela, acima da NavBar.
 *
 * Herdou o papel do banner do topo, que por sua vez substituiu um alerta modal com
 * "Descartar" a um toque: aqui só se volta para o treino. Descartar continua dentro da
 * própria sessão.
 */
export const ActiveSessionPill = ({ session }: ActiveSessionPillProps) => {
    const [, navigate] = useLocation();
    const { elapsedSeconds } = useWorkoutTimer(session.startedAt);

    return (
        <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            onClick={() => navigate(`${path.ACTIVE_WORKOUT}/${session.workoutId}`)}
            aria-label={`Voltar para o treino em andamento: ${session.workout?.name ?? "treino"}`}
            className="glass-bar pointer-events-auto h-11 max-w-[300px] rounded-full pl-4 pr-3 flex items-center gap-2"
        >
            <span className="size-2 rounded-full bg-primary animate-pulse shrink-0" aria-hidden />
            <span className="min-w-0 text-[13px] font-medium truncate">
                {session.workout?.name ?? "Treino em andamento"}
            </span>
            <span className="text-[13px] text-muted-foreground tabular-nums shrink-0">
                {formatTime(elapsedSeconds)}
            </span>
            <ChevronRight className="size-4 text-muted-foreground shrink-0" aria-hidden />
        </motion.button>
    );
};
