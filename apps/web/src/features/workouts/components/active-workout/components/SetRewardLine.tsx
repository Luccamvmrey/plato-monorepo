import { AnimatePresence, motion } from "framer-motion";
import { SetRewardBadge } from "@/features/workouts/components/active-workout/exercise-stack/records/SetRewardBadge";
import type { LatestSetReward } from "@/features/workouts/hooks/useSetRewards";

const sentence = ({ reward }: LatestSetReward) => {
    switch (reward.kind) {
        case "record":    return "Maior carga que você já fez";
        case "more_reps": return "Mais reps que da última vez";
        case "more_load": return "Mais carga que da última vez";
    }
};

/** Uma linha que sobe, fica 5 s e desce. Anunciada ao leitor de tela pelo role=status. */
export const SetRewardLine = ({ latest }: { latest: LatestSetReward | null }) => (
    <AnimatePresence initial={false}>
        {latest && (
            <motion.div
                key={latest.logId}
                role="status"
                initial={{ opacity: 0, y: 8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="overflow-hidden"
            >
                <div className="flex items-center gap-2 px-2 pt-1 pb-2 min-w-0">
                    <SetRewardBadge reward={latest.reward} isFresh />
                    <p className="text-[13px] min-w-0 truncate">
                        <span className="font-medium">{sentence(latest)}</span>
                        <span className="text-muted-foreground"> · {latest.exerciseName}</span>
                    </p>
                </div>
            </motion.div>
        )}
    </AnimatePresence>
);
