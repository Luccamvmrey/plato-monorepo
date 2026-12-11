import { motion, type Variants } from "framer-motion";
import { FloatingActionBar } from "@/core/components/FloatingActionBar.tsx";
import { CheckCircle2, Share } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { WorkoutSummarySkeleton } from "../components/workout-summary/WorkoutSummarySkeleton";
import { path } from "@/core/constants/path.ts";
import { NotificationPromptCard } from "@/features/notifications/components/NotificationPromptCard.tsx";
import { useWorkoutSummaryLogic } from "@/features/workouts/hooks/useWorkoutSummaryLogic.ts";
import { useStreakData } from "@/features/user/hooks/useStreakData";
import { formatDateShort } from "@/core/utils/formatters";
import { buildSummaryLead, buildSummaryMetrics } from "@/features/workouts/utils/summary-headline";
import { useShareSessionResult } from "@/features/workouts/hooks/useShareSessionResult";
import SummaryPRBanner from "../components/workout-summary/SummaryPRBanner";
import StreakBanner from "../components/workout-summary/StreakBanner";
import SummaryMetricsGrid from "../components/workout-summary/SummaryMetricsGrid";
import SummaryExerciseList from "../components/workout-summary/SummaryExerciseList";
import SummaryVolumeChart from "../components/workout-summary/SummaryVolumeChart";
import { useJamSessionSummary } from "@/features/jam/hooks/useJamSessionSummary";
import { JamSummaryCard } from "@/features/jam/components/JamSummaryCard";

const stagger: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

const staggerItem: Variants = {
    hidden: { opacity: 0, y: 14 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 28 } },
};

const WorkoutSummaryPage = () => {
    const { navigate, workoutSession, workout, stats, handleFinish, isLoading } =
        useWorkoutSummaryLogic();
    const { data: streakData } = useStreakData();
    const jamSummary = useJamSessionSummary(workoutSession?.jamId);
    const share = useShareSessionResult({ workoutSession, workout, stats, streak: streakData, jam: jamSummary });

    if (isLoading) return <WorkoutSummarySkeleton />;

    if (!workoutSession || !workout || !stats) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-4">
                <p className="text-muted-foreground">Dados do treino não encontrados.</p>
                <Button onClick={() => navigate(path.WORKOUTS)}>Voltar</Button>
            </div>
        );
    }

    const lead = buildSummaryLead(stats, workoutSession.trackingMode);
    const metrics = buildSummaryMetrics(stats);

    return (
        <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="flex flex-col gap-3 pb-[184px]"
        >
            <motion.header variants={staggerItem} className="pt-2 pb-1">
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-success">
                    <CheckCircle2 className="size-4" aria-hidden />
                    Treino concluído
                </p>
                <h1 className="text-[24px] font-semibold tracking-[-0.03em] leading-tight mt-1.5">{workout.name}</h1>
                {workoutSession.completedAt && (
                    <p className="text-[13px] text-muted-foreground mt-1">
                        {formatDateShort(workoutSession.completedAt)}
                    </p>
                )}
                {streakData && <StreakBanner streak={streakData} />}
            </motion.header>

            <SummaryPRBanner newPRs={stats.newPRs} />
            <SummaryMetricsGrid lead={lead} metrics={metrics} />
            {jamSummary && (
                <motion.div variants={staggerItem}>
                    <JamSummaryCard summary={jamSummary} />
                </motion.div>
            )}
            <NotificationPromptCard completedAt={workoutSession.completedAt} />
            <SummaryExerciseList exercises={stats.completedExercises} unexecuted={stats.unexecuted} />
            <SummaryVolumeChart volumeByGroup={stats.volumeByGroup} />

            {/* Sits above the NavBar rather than sharing `bottom-0` with it —
                the NavBar is z-50 and would otherwise render on top, making this
                the page's primary action unclickable. `.bottom-navbar` em vez de
                `bottom-[92px]` cru: a NavBar mede 92px + safe-area-inset, então o
                valor fixo deixava o botão parcialmente sob a barra em aparelho
                com notch. */}
            <FloatingActionBar aboveNav className="flex gap-2">
                <Button
                    variant="outline"
                    onClick={share.handleShare}
                    disabled={!share.isReady}
                    className="h-12 rounded-2xl font-medium text-[15px] tracking-[-0.01em] px-4"
                >
                    <Share className="size-4" aria-hidden />
                    Compartilhar
                </Button>
                <Button
                    onClick={handleFinish}
                    className="flex-1 h-12 rounded-2xl font-medium text-[15px] tracking-[-0.01em] bg-primary text-primary-foreground"
                >
                    Concluir
                </Button>
            </FloatingActionBar>
        </motion.div>
    );
};

export default WorkoutSummaryPage;
