import { ChevronRight, ThermometerSun } from "lucide-react";
import { formatWeightPtBr } from "@plato/shared";
import type { WarmupSet } from "@/features/workouts/workout.types.ts";

type WarmupSummaryProps = {
    sets: WarmupSet[];
    onClick?: () => void;
};

/** Uma linha só, acima das séries de trabalho: o aquecimento à vista sem disputar espaço. */
const WarmupSummary = ({ sets, onClick }: WarmupSummaryProps) => {
    if (sets.length === 0) return null;

    const text = sets
        .map((set) => `${set.weight != null ? formatWeightPtBr(set.weight) : "—"}×${set.reps}`)
        .join(" · ");

    return (
        <button
            type="button"
            onClick={onClick}
            disabled={!onClick}
            className="w-full flex items-center gap-2 h-9 px-3 rounded-lg text-left text-[13px] text-muted-foreground"
        >
            <ThermometerSun className="size-4 shrink-0" aria-hidden />
            <span className="shrink-0">Aquecimento</span>
            <span className="flex-1 min-w-0 truncate tabular-nums text-foreground/80">{text}</span>
            {onClick && <ChevronRight className="size-4 shrink-0" aria-hidden />}
        </button>
    );
};

export default WarmupSummary;
