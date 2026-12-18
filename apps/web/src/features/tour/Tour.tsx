import { motion, useReducedMotion } from "framer-motion";
import { Dialog } from "radix-ui";
import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";
import type { TourId } from "./tour-steps";
import { useTour } from "./useTour";
import { useTargetRect, type TargetRect } from "./useTargetRect";

const EASE = [0.16, 1, 0.3, 1] as const;
const MARGIN = 16;
const BOX_MAX_WIDTH = 320;
/** Folga entre o elemento e o recorte, e entre o recorte e a caixa. */
const PADDING = 6;
const GAP = 14;
const ARROW = 12;

/** A caixa fica do lado com mais espaço, alinhada ao alvo sem sair da tela. */
const placeBox = (rect: TargetRect | null) => {
    const width = Math.min(BOX_MAX_WIDTH, window.innerWidth - MARGIN * 2);
    if (!rect) return { box: { width, left: (window.innerWidth - width) / 2, top: "38%" }, arrow: null };

    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(center - width / 2, MARGIN), window.innerWidth - width - MARGIN);
    const isAbove = rect.top + rect.height / 2 > window.innerHeight / 2;
    const offset = PADDING + GAP;

    return {
        box: isAbove
            ? { width, left, bottom: window.innerHeight - rect.top + offset }
            : { width, left, top: rect.top + rect.height + offset },
        arrow: { isAbove, left: center - left - ARROW / 2 },
    };
};

type TourProps = {
    id: TourId;
    /** Verdadeiro quando a tela já tem o conteúdo que o tour aponta. */
    isScreenReady: boolean;
};

/**
 * As caixinhas da primeira abertura: escurecem a tela, recortam um elemento por vez e
 * dizem para que ele serve. O app por baixo não recebe toque enquanto o tour está aberto.
 */
export const Tour = ({ id, isScreenReady }: TourProps) => {
    const { step, position, total, isLast, next, back, close } = useTour(id, isScreenReady);
    const rect = useTargetRect(step?.target);
    const reduceMotion = useReducedMotion();

    if (!step) return null;

    const isMeasuring = !!step.target && !rect;
    const { box, arrow } = placeBox(rect);

    return (
        <Dialog.Root open onOpenChange={(open) => !open && close()}>
            <Dialog.Portal>
                <Dialog.Content
                    className="fixed inset-0 z-[60] outline-none"
                    // Foco no tour, e não num botão: sem contorno de seleção ao abrir, e o
                    // teclado não alcança a tela de trás.
                    onOpenAutoFocus={(event) => {
                        event.preventDefault();
                        (event.currentTarget as HTMLElement).focus();
                    }}
                >
                    {rect ? (
                        // O escuro é a sombra do próprio recorte: uma peça só, que desliza
                        // de um elemento para o outro.
                        <motion.div
                            aria-hidden
                            initial={false}
                            animate={{
                                top: rect.top - PADDING,
                                left: rect.left - PADDING,
                                width: rect.width + PADDING * 2,
                                height: rect.height + PADDING * 2,
                                borderRadius: Math.min(rect.radius, rect.height / 2) + PADDING,
                            }}
                            transition={{ duration: reduceMotion ? 0 : 0.28, ease: EASE }}
                            className="fixed ring-2 ring-primary shadow-[0_0_0_200vmax_rgb(0_0_0/0.72)]"
                        />
                    ) : (
                        <div aria-hidden className="fixed inset-0 bg-black/[0.72]" />
                    )}

                    {/* Escondida, e não ausente, até medir: o leitor de tela precisa do título
                        desde a abertura. */}
                    <motion.div
                        key={position}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, ease: EASE }}
                        style={{ ...box, visibility: isMeasuring ? "hidden" : "visible" }}
                        className="fixed rounded-2xl bg-popover text-popover-foreground border border-border p-4 flex flex-col gap-3"
                    >
                        {arrow && (
                            <span
                                aria-hidden
                                style={{ left: arrow.left, width: ARROW, height: ARROW }}
                                className={cn(
                                    "absolute rotate-45 bg-popover border-border",
                                    arrow.isAbove ? "-bottom-[6.5px] border-b border-r" : "-top-[6.5px] border-t border-l"
                                )}
                            />
                        )}

                        <div aria-live="polite" className="flex flex-col gap-1">
                            <Dialog.Title className="text-[17px] font-semibold tracking-[-0.02em]">{step.title}</Dialog.Title>
                            <Dialog.Description className="text-[14px] leading-snug text-muted-foreground">
                                {step.text}
                            </Dialog.Description>
                        </div>

                        <div className="flex items-center gap-1">
                            <span className="flex-1 text-[13px] text-muted-foreground tabular-nums">
                                {position} de {total}
                            </span>
                            {!isLast && position === 1 && (
                                <Button variant="ghost" className="h-11 px-3 font-normal text-muted-foreground" onClick={close}>
                                    Pular
                                </Button>
                            )}
                            {position > 1 && (
                                <Button variant="ghost" className="h-11 px-3 font-normal text-muted-foreground" onClick={back}>
                                    Voltar
                                </Button>
                            )}
                            <Button className="h-11 px-4 font-medium" onClick={next}>
                                {isLast ? "Entendi" : "Próximo"}
                            </Button>
                        </div>
                    </motion.div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
};
