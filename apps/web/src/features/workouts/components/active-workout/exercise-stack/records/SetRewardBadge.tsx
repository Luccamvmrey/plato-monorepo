import { motion } from "framer-motion";
import { Trophy, TrendingUp } from "lucide-react";
import { formatWeightPtBr, type SetReward } from "@plato/shared";
import { UNITS } from "@/core/constants/units.ts";
import { cn } from "@/lib/utils.ts";

const label = (reward: SetReward) => {
    switch (reward.kind) {
        case "record":    return { short: "Recorde", spoken: `Recorde de carga: ${formatWeightPtBr(reward.load)} ${UNITS.WEIGHT}` };
        case "more_reps": return {
            short: `+${reward.delta} ${reward.delta === 1 ? UNITS.REPS : `${UNITS.REPS}s`}`,
            spoken: `${reward.delta} ${reward.delta === 1 ? "repetição" : "repetições"} a mais que da última vez`,
        };
        case "more_load": return {
            short: `+${formatWeightPtBr(reward.delta)} ${UNITS.WEIGHT}`,
            spoken: `${formatWeightPtBr(reward.delta)} ${UNITS.WEIGHT} a mais que da última vez`,
        };
    }
};

/**
 * O selo de uma série que superou a anterior. Recorde em âmbar (a cor de recorde do
 * resumo), progresso em verde. Só a série que acabou de ser feita entra com mola;
 * as outras já estão no lugar. Quem anuncia ao leitor de tela é a linha da barra
 * (SetRewardLine), uma vez só.
 */
export const SetRewardBadge = ({ reward, isFresh }: { reward: SetReward; isFresh: boolean }) => {
    const { short, spoken } = label(reward);
    const isRecord = reward.kind === "record";
    const Icon = isRecord ? Trophy : TrendingUp;

    return (
        <motion.span
            aria-label={spoken}
            initial={isFresh ? { scale: 0.4, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 520, damping: 18, delay: 0.15 }}
            className={cn(
                "inline-flex items-center gap-1 h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0",
                isRecord ? "bg-pr/15 text-pr" : "bg-success/15 text-success"
            )}
        >
            <Icon className="size-3" strokeWidth={2.5} aria-hidden />
            <span aria-hidden>{short}</span>
        </motion.span>
    );
};
