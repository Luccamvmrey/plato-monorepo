import { useEffect, useRef, type ReactNode } from "react";
import { motion } from "framer-motion";

/**
 * Envolve um item de lista: se for o que acabou de ser salvo, rola até ele e acende
 * um brilho que some em ~1,2 s. Responde "onde foi parar o que eu salvei?" sem texto.
 */
export const SavedHighlight = ({ active, children }: { active: boolean; children: ReactNode }) => {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (active) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, [active]);

    return (
        <div ref={ref} className="relative">
            {children}
            {active && (
                <motion.span
                    aria-hidden
                    className="absolute inset-0 rounded-2xl pointer-events-none ring-2 ring-primary/60 bg-primary/10"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 1.4, times: [0, 0.2, 1], ease: "easeOut", delay: 0.25 }}
                />
            )}
        </div>
    );
};
