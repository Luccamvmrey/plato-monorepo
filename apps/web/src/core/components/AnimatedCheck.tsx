import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

type AnimatedCheckProps = {
    className?: string;
    /** Com círculo em volta, como o CheckCircle2 do lucide: para "exercício concluído". */
    circle?: boolean;
    /** false = já desenhado. Para o que já estava feito quando a tela abriu. */
    play?: boolean;
    strokeWidth?: number;
};

/**
 * Um check que se desenha: o traço corre em ~0,3 s com uma pequena mola na escala.
 * Para confirmações: o movimento diz "feito" mais rápido que uma palavra parada na
 * tela. Com movimento reduzido, o MotionConfig global faz aparecer pronto.
 */
export const AnimatedCheck = ({ className, circle = false, play = true, strokeWidth }: AnimatedCheckProps) => {
    const from = play ? { pathLength: 0 } : false;
    return (
        <motion.svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth ?? (circle ? 2 : 3)}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className={cn("size-4 shrink-0", className)}
            initial={play ? { scale: 0.6 } : false}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 600, damping: 15 }}
        >
            {circle && (
                <motion.circle
                    cx="12" cy="12" r="10"
                    initial={from}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                />
            )}
            <motion.path
                d={circle ? "M8 12.5l2.8 2.8L16.5 9.5" : "M5 12.5l4.5 4.5L19 7.5"}
                initial={from}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.28, ease: "easeOut", delay: circle && play ? 0.2 : 0 }}
            />
        </motion.svg>
    );
};
