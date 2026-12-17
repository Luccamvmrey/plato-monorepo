import { Flame } from "lucide-react";
import type { StreakData } from "@/features/user/hooks/useStreakData";
import { motion } from "framer-motion";
import { StreakDayMarker } from "@/core/components/StreakDayMarker.tsx";
import { useNewStreakDays } from "@/features/workouts/hooks/useNewStreakDays";

type Props = { streak: StreakData };

/** Sem caixa: é contexto da tela, não um item dela. A caixa competia com o próximo treino. */
const StreakWidget = ({ streak }: Props) => {
    // O dia do treino acende na primeira volta à lista: o marcador cresce com mola e a
    // chama dá um balanço. Uma vez só; nas visitas seguintes fica parado.
    const newDays = useNewStreakDays(streak);
    const lit = newDays.size > 0;

    return (
    <div className="flex items-center justify-between gap-3 px-1">
        <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <motion.span
                className="shrink-0"
                initial={false}
                animate={lit ? { rotate: [0, -14, 10, -6, 0], scale: [1, 1.25, 1] } : undefined}
                transition={{ duration: 0.7, delay: 0.5, ease: "easeOut" }}
            >
                <Flame className="size-4 text-pr" aria-hidden="true" />
            </motion.span>
            <span className="font-medium text-foreground tabular-nums">{streak.currentStreak}</span>
            {streak.currentStreak === 1 ? "dia seguido" : "dias seguidos"}
        </p>

        <div className="flex items-center gap-1">
            {streak.weekDays.map((day) => (
                <motion.span
                    key={day.date}
                    className="flex"
                    initial={newDays.has(day.date) ? { scale: 0.2 } : false}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 12, delay: 0.35 }}
                >
                    <StreakDayMarker status={day.status} />
                </motion.span>
            ))}
        </div>
    </div>
    );
};

export default StreakWidget;
