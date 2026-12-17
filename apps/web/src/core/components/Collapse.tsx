import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Conteúdo de acordeão que abre e fecha pela altura, em vez de surgir de uma vez.
 * 220 ms com a mesma curva das trocas de tela; o conteúdo só existe no DOM aberto.
 * `initial={false}`: o que já está aberto ao montar não anima.
 */
export const Collapse = ({ open, children }: { open: boolean; children: ReactNode }) => (
    <AnimatePresence initial={false}>
        {open && (
            <motion.div
                key="collapse"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{
                    height: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
                    opacity: { duration: 0.16 },
                }}
                className="overflow-hidden"
            >
                {children}
            </motion.div>
        )}
    </AnimatePresence>
);
