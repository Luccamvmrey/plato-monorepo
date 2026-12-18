import { motion, type Variants } from "framer-motion";
import { useState } from "react";
import { useWorkouts } from "@/features/workouts/hooks/useWorkouts.ts";
import { useActiveProgram } from "@/features/workouts/hooks/useActiveProgram.ts";
import { useStreakData, isStreakWorthShowing } from "@/features/user/hooks/useStreakData";
import ActiveProgramBanner from "@/features/workouts/components/program/ActiveProgramBanner.tsx";
import { WorkoutListSkeleton } from "@/features/workouts/components/workout-list/WorkoutListSkeleton.tsx";
import WorkoutListHeader from "@/features/workouts/components/workout-list/WorkoutListHeader.tsx";
import WorkoutList from "@/features/workouts/components/workout-list/WorkoutList.tsx";
import { Tour } from "@/features/tour/Tour.tsx";
import StreakWidget from "@/features/workouts/components/workout-list/StreakWidget.tsx";

const stagger: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

const staggerItem: Variants = {
    hidden: { opacity: 0, y: 14 },
    show: {
        opacity: 1,
        y: 0,
        transition: { type: "spring", stiffness: 380, damping: 28 },
    },
};

const WorkoutListPage = () => {
    const [showArchived, setShowArchived] = useState(false);
    const { userWorkoutsQuery, lastCompletedSessionQuery } = useWorkouts(undefined, !showArchived);
    const { data: streakData } = useStreakData();
    const { data: activeProgram } = useActiveProgram();

    const { data: workouts, isLoading } = userWorkoutsQuery;
    const lastCompletedWorkoutId = lastCompletedSessionQuery.data?.workoutId;

    return (
        <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="h-full flex flex-col gap-3 mb-[100px]"
        >
            <motion.div variants={staggerItem}>
                <WorkoutListHeader />
            </motion.div>

            {streakData && isStreakWorthShowing(streakData) && !showArchived && (
                <motion.div variants={staggerItem}>
                    <StreakWidget streak={streakData} />
                </motion.div>
            )}

            <motion.div variants={staggerItem} className="flex-1 flex flex-col mt-1">
                {/* O esqueleto precisa ser escolhido ANTES do WorkoutList: com
                    `workouts` ainda undefined ele já decidiu que a lista está
                    vazia, e o "Crie seu primeiro treino" piscava atrás do
                    overlay borrado em todo carregamento. */}
                {isLoading ? (
                    <WorkoutListSkeleton />
                ) : (
                    <WorkoutList
                        workouts={workouts}
                        isArchivedView={showArchived}
                        lastCompletedWorkoutId={lastCompletedWorkoutId}
                        cycle={activeProgram?.cycle}
                        programName={activeProgram?.program.name}
                    />
                )}
            </motion.div>

            {/* Fica fora da visão de arquivados: lá a rotação não diz nada. */}
            {!showArchived && (
                <motion.div variants={staggerItem}>
                    <ActiveProgramBanner />
                </motion.div>
            )}

            <motion.div variants={staggerItem} className="flex justify-center">
                <button
                    type="button"
                    onClick={() => setShowArchived(!showArchived)}
                    className="min-h-11 px-3 text-[13px] text-muted-foreground"
                >
                    {showArchived ? "Voltar para os treinos ativos" : "Ver treinos arquivados"}
                </button>
            </motion.div>

            <Tour id="home" isScreenReady={!isLoading && !showArchived} />
        </motion.div>
    );
};

export default WorkoutListPage;
