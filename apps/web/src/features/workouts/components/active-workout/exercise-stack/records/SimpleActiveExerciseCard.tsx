import { motion } from "framer-motion";
import { ArrowLeftRight, SkipForward, ThermometerSun } from "lucide-react";
import AlternativesSheet from "@/features/workouts/components/workout-editor/AlternativesSheet.tsx";
import { useSimpleExerciseCardLogic } from "@/features/workouts/hooks/useSimpleExerciseCardLogic.ts";
import type { EnrichedExerciseRecord, ExerciseHistoryMap } from "@/features/workouts/workout.types.ts";
import SessionGroupBadge from "../../components/SessionGroupBadge";
import ExerciseWeightField from "./ExerciseWeightField";
import SetTiles from "./SetTiles";
import ExerciseNotes from "./ExerciseNotes";
import ExerciseActionBar, { type ExerciseAction } from "./ExerciseActionBar";
import WarmupSheet from "./WarmupSheet";
import WarmupSummary from "./WarmupSummary";
import { useWarmupEditor } from "@/features/workouts/hooks/useWarmupEditor.ts";

type SimpleActiveExerciseCardProps = {
    record: EnrichedExerciseRecord;
    sessionId: number;
    lastWeight?: number;
    history?: ExerciseHistoryMap;
};

const SimpleActiveExerciseCard = ({ record, sessionId, lastWeight, history }: SimpleActiveExerciseCardProps) => {
    const {
        repLabel,
        showWeight,
        weight,
        handleDone,
        handleUndo,
        canChangePlan,
        alternativesOpen,
        openAlternatives,
        closeAlternatives,
        handleSubstitute,
        handleSkip,
        canSkipSet,
        handleSkipSet,
        isChangingPlan,
    } = useSimpleExerciseCardLogic(record, sessionId, lastWeight);
    const warmup = useWarmupEditor(record, sessionId, lastWeight ?? null);

    const exerciseActions: ExerciseAction[] = [
        ...(warmup.canWarmup ? [{ key: "warmup", label: "Aquecer", icon: ThermometerSun, onClick: warmup.open, active: record.warmupSets.length > 0 }] : []),
        ...(canChangePlan ? [{ key: "swap", label: "Trocar", icon: ArrowLeftRight, onClick: openAlternatives, disabled: isChangingPlan }] : []),
        ...(canChangePlan && record.logs.length === 0 ? [{ key: "skip", label: "Pular", icon: SkipForward, onClick: handleSkip, disabled: isChangingPlan }] : []),
        // Depois da primeira série, o lugar do "Pular" é de "Pular série": o exercício já
        // começou, e o que sobra é decidir que hoje ficam menos séries.
        ...(canSkipSet ? [{ key: "skip-set", label: "Pular série", icon: SkipForward, onClick: handleSkipSet }] : []),
    ];

    return (
        <motion.div
            layout
            data-keyboard-anchor
            className="border-2 border-primary/40 rounded-2xl bg-card p-4 flex flex-col gap-4"
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-2 min-w-0">
                    <h2 className="text-[20px] font-semibold tracking-[-0.02em] leading-tight text-foreground">
                        {record.exercise.name}
                    </h2>
                    <SessionGroupBadge group={record.group} className="self-start" />
                </div>

            </div>

            <WarmupSummary sets={record.warmupSets} onClick={warmup.canWarmup ? warmup.open : undefined} />

            <ExerciseNotes
                sessionId={sessionId}
                exerciseId={record.exerciseId}
                exerciseName={record.exercise.name}
                observation={record.observation}
                history={history}
            />

            <SetTiles
                total={record.effectiveTargetSets}
                done={record.logs.length}
                repLabel={repLabel}
                onDone={handleDone}
                onUndo={handleUndo}
            />

            {showWeight && (
                <ExerciseWeightField
                    id={`weight-${record.exerciseId}`}
                    value={weight.value}
                    onChange={weight.handleChange}
                    onStep={weight.handleStep}
                    onRepeat={weight.handleRepeat}
                    lastWeight={lastWeight}
                />
            )}

            <AlternativesSheet
                target={alternativesOpen ? record.exercise : null}
                onClose={closeAlternatives}
                onSelect={handleSubstitute}
                isPending={isChangingPlan}
            />
            <ExerciseActionBar actions={exerciseActions} />
            <WarmupSheet exerciseName={record.exercise.name} editor={warmup} />
        </motion.div>
    );
};

export default SimpleActiveExerciseCard;
