import { Pencil } from "lucide-react";
import { AnimatedCheck } from "@/core/components/AnimatedCheck.tsx";
import { cn } from "@/lib/utils.ts";
import type { SessionSet } from "@/features/workouts/workout.types.ts";
import { UNITS } from "@/core/constants/units.ts";
import { formatWeightPtBr } from "@plato/shared";
import { motion } from "framer-motion";
import { SetRewardBadge } from "./SetRewardBadge";
import type { SetRewardState } from "@/features/workouts/hooks/useSetRewards";

type CompletedSetRowProps = {
    log: SessionSet;
    /** Desvio em relação à carga prescrita. A comparação é feita no card, que tem o advice. */
    deviation?: "up" | "down";
    /** Com ele a linha vira botão de correção. Sem ele (sessão legada, histórico), só leitura. */
    onEdit?: () => void;
    /** O que esta série superou do último treino. Sem ele, a linha é a de sempre. */
    reward?: SetRewardState;
    /** Acabou de ser confirmada: entra deslizando e o check se desenha. */
    isNew?: boolean;
};

/** Uma linha de uma lista: quem a usa desenha o contêiner e os divisores. */
export const CompletedSetRow = ({ log, deviation, onEdit, reward, isNew = false }: CompletedSetRowProps) => {
    const Row = onEdit ? "button" : "div";

    return (
    // Só a série nova abre espaço: 160 ms, curto porque acontece a cada série.
    <motion.div
        initial={isNew ? { height: 0, opacity: 0 } : false}
        animate={{ height: "auto", opacity: 1 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="overflow-hidden"
    >
    <Row
        {...(onEdit ? { type: "button" as const, onClick: onEdit, "aria-label": `Corrigir ${UNITS.SINGLE_SET} ${log.setNumber}` } : {})}
        className={cn(
            "relative w-full flex items-center gap-2.5 h-10 px-3 text-left",
            onEdit && "active:bg-muted/50 transition-colors"
        )}
    >
        {/* Um clarão que some em pouco mais de 1 s: chama o olho para a linha certa sem
            ficar. Só na série que acabou de ser feita. */}
        {reward?.isFresh && (
            <motion.span
                aria-hidden
                className={cn(
                    "absolute inset-0 pointer-events-none",
                    reward.reward.kind === "record" ? "bg-pr/20" : "bg-success/15"
                )}
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 1.2, ease: "easeOut", delay: 0.2 }}
            />
        )}
        <AnimatedCheck play={isNew} strokeWidth={2.5} className="text-success" />
        <span className="text-[13px] text-muted-foreground tabular-nums w-11 shrink-0">
            {UNITS.SINGLE_SET} {log.setNumber}
        </span>
        {reward && <SetRewardBadge reward={reward.reward} isFresh={reward.isFresh} />}
        <span className="ml-auto text-[13px] font-medium tabular-nums whitespace-nowrap">
            {deviation && (
                <span
                    aria-label={deviation === "up" ? "acima do prescrito" : "abaixo do prescrito"}
                    className="mr-1 text-muted-foreground"
                >
                    {deviation === "up" ? "↑" : "↓"}
                </span>
            )}
            {/* != null e não truthiness: 0 kg é carga legítima. Null é o modo
                simplificado, em que peso e RPE podem não existir. */}
            {[
                log.actualWeight != null ? `${formatWeightPtBr(log.actualWeight)} ${UNITS.WEIGHT}` : null,
                `${log.actualReps} ${UNITS.REPS}s`,
            ].filter(Boolean).join(" × ")}
        </span>
        {log.rpe != null && (
            <span className="text-[13px] text-muted-foreground tabular-nums w-[52px] text-right shrink-0">
                RPE {log.rpe}
            </span>
        )}
        {onEdit && <Pencil className="size-3.5 text-muted-foreground/50 shrink-0" aria-hidden />}
    </Row>
    </motion.div>
    );
};
