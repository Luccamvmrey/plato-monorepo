import { useEffect, useState } from "react";
import { findTourTarget } from "./useTour";

export interface TargetRect {
    top: number;
    left: number;
    width: number;
    height: number;
    radius: number;
}

const measure = (element: HTMLElement): TargetRect => {
    const { top, left, width, height } = element.getBoundingClientRect();
    return { top, left, width, height, radius: parseFloat(getComputedStyle(element).borderRadius) || 0 };
};

const isSame = (a: TargetRect | null, b: TargetRect) =>
    !!a && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

/**
 * Onde está o elemento apontado, quadro a quadro: dado que chega, fonte que carrega e a
 * barra do navegador que some movem o alvo com o tour aberto. Só renderiza quando muda.
 */
export const useTargetRect = (target: string | undefined) => {
    const [rect, setRect] = useState<TargetRect | null>(null);

    useEffect(() => {
        if (!target) return;

        findTourTarget(target)?.scrollIntoView({ block: "center" });

        let frame = requestAnimationFrame(function track() {
            const element = findTourTarget(target);
            if (element) {
                const next = measure(element);
                setRect((current) => (isSame(current, next) ? current : next));
            }
            frame = requestAnimationFrame(track);
        });

        return () => cancelAnimationFrame(frame);
    }, [target]);

    return target ? rect : null;
};
