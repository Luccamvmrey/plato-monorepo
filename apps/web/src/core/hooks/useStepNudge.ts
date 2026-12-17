import { useAnimationControls } from "framer-motion";

/**
 * O número que muda por +/− entra rolando do lado do passo, como num contador:
 * subir vem de baixo, descer vem de cima. 180 ms, porque é toque repetido.
 */
export const useStepNudge = () => {
    const controls = useAnimationControls();

    const nudge = (direction: 1 | -1) => {
        void controls.start({
            y: [direction * 8, 0],
            opacity: [0.35, 1],
            transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
        });
    };

    return { controls, nudge };
};

/** Para quando a caixa inteira se move junto (campo com borda): um aperto, não um rolar. */
export const useStepPulse = () => {
    const controls = useAnimationControls();
    const pulse = () => {
        void controls.start({ scale: [0.97, 1], transition: { duration: 0.16, ease: "easeOut" } });
    };
    return { controls, pulse };
};
