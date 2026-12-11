import type { EnrichedExerciseRecord } from "@/features/workouts/workout.types.ts";

type SessionProgressProps = {
    exerciseStack: EnrichedExerciseRecord[];
};

/**
 * Só a barra do treino inteiro. O nome e o "set 2/3" que ficavam acima dela repetiam o
 * card logo abaixo, que agora mostra a posição no título.
 */
export const SessionProgress = ({ exerciseStack }: SessionProgressProps) => {
    const totalSets = exerciseStack.reduce((acc, ex) => acc + ex.targetSets, 0);
    const completedSets = exerciseStack.reduce((acc, ex) => acc + ex.logs.length, 0);
    const progress = totalSets > 0 ? (completedSets / totalSets) * 100 : 0;

    return (
        <div className="flex flex-col gap-1.5">
            <div className="h-[3px] bg-muted rounded-full w-full overflow-hidden">
                <div
                    className="h-[3px] bg-success rounded-full transition-all duration-[400ms] ease-out"
                    style={{ width: `${progress}%` }}
                />
            </div>
        </div>
    );
};
