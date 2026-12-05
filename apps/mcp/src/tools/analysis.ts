import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { prisma } from "@plato/database";
import {
    calculateE1RM,
    calculateTotalVolume,
    setVolume,
    externalLoad,
    summarizePlannedVolume,
    findSinglePointMuscles,
    weeklyExposures,
    estimateSessionsPerWeek,
    summarizeExecutedVolume,
    EXECUTED_VOLUME_BASELINE_WEEKS,
} from "@plato/shared";

const DAY_MS = 24 * 60 * 60 * 1000;

export function registerAnalysisTools(server: McpServer, requireAuth: () => number) {
    server.registerTool(
        "analyze_session",
        {
            title: "Analyze Session",
            description:
                "Post-workout analysis of a completed session: total volume (kg), average RPE, duration, estimated 1RM per exercise, and set-by-set breakdown.",
            inputSchema: z.object({
                session_id: z.number().describe("Session ID to analyze"),
            }),
        },
        async ({ session_id }) => {
            const userId = requireAuth();

            const session = await prisma.workoutSession.findUnique({
                where: { id: session_id, userId },
                include: {
                    workout: { select: { id: true, name: true } },
                    sessionSet: {
                        orderBy: { setNumber: "asc" },
                        include: { exercise: true },
                    },
                },
            });

            if (!session) return { content: [{ type: "text" as const, text: "Session not found." }], isError: true };

            const totalVolume = calculateTotalVolume(session.sessionSet);

            const rpeValues = session.sessionSet.filter((s) => s.rpe != null).map((s) => s.rpe!);
            const averageRpe = rpeValues.length > 0 ? Math.round((rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length) * 10) / 10 : null;

            let durationMinutes: number | null = null;
            if (session.completedAt) {
                durationMinutes = Math.round((session.completedAt.getTime() - session.startedAt.getTime()) / 60000);
            }

            const exerciseMap = new Map<number, { name: string; sets: typeof session.sessionSet }>();
            for (const set of session.sessionSet) {
                if (!exerciseMap.has(set.exerciseId)) {
                    exerciseMap.set(set.exerciseId, { name: set.exercise.name, sets: [] });
                }
                exerciseMap.get(set.exerciseId)!.sets.push(set);
            }

            const exerciseSummaries = Array.from(exerciseMap.entries()).map(([exerciseId, { name, sets }]) => {
                const bestSet = sets.reduce((best, s) => {
                    const load = externalLoad(s);
                    const bestLoad = externalLoad(best);
                    return load > bestLoad ? s : best;
                });

                // `externalLoad` já soma a barra: passá-la de novo a calculateE1RM contava duas vezes.
                const load = externalLoad(bestSet);
                const e1rm = load > 0 && bestSet.actualReps > 0 && bestSet.rpe != null
                    ? calculateE1RM(load, bestSet.actualReps, bestSet.rpe)
                    : null;

                const volume = sets.reduce((sum, s) => sum + setVolume(s), 0);

                return {
                    exerciseId,
                    name,
                    sets: sets.length,
                    volume: Math.round(volume),
                    bestSet: { weight: load, reps: bestSet.actualReps, rpe: bestSet.rpe },
                    estimatedE1RM: e1rm ? Math.round(e1rm * 10) / 10 : null,
                };
            });

            const result = {
                sessionId: session.id,
                workout: session.workout?.name ?? "Unknown",
                date: session.startedAt.toISOString().split("T")[0],
                durationMinutes,
                totalVolume: Math.round(totalVolume),
                totalSets: session.sessionSet.length,
                averageRpe,
                exercises: exerciseSummaries,
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        }
    );

    server.registerTool(
        "analyze_workout_volume",
        {
            title: "Analyze Workout Volume",
            description:
                "Analyze planned volume per muscle group for a workout or all active workouts. Shows sets per muscle, single points of failure (muscle served by only one workout), and estimated weekly exposures.",
            inputSchema: z.object({
                workout_id: z.number().optional().describe("Specific workout ID. If omitted, analyzes all active workouts."),
            }),
        },
        async ({ workout_id }) => {
            const userId = requireAuth();

            const workouts = await prisma.workout.findMany({
                where: { userId, ...(workout_id ? { id: workout_id } : { isActive: true }) },
                include: {
                    workoutExercise: {
                        include: { exercise: { select: { id: true, name: true, targetMuscle: true } } },
                    },
                },
            });

            if (workouts.length === 0) {
                return { content: [{ type: "text" as const, text: "No workouts found." }], isError: true };
            }

            const planned = workouts.map((w) => ({
                id: w.id,
                name: w.name,
                exercises: w.workoutExercise.map((we) => ({
                    name: we.exercise.name,
                    targetMuscle: we.exercise.targetMuscle,
                    targetSets: we.targetSets,
                })),
            }));

            const volumeByMuscle = summarizePlannedVolume(planned);
            const singlePoints = findSinglePointMuscles(volumeByMuscle, workouts.length);

            const sessions = await prisma.workoutSession.findMany({
                where: { userId, completedAt: { not: null } },
                orderBy: { completedAt: "desc" },
                take: 30,
                select: { completedAt: true },
            });

            const sessionsPerWeek = estimateSessionsPerWeek(sessions.map((s) => s.completedAt!));

            const exposures = sessionsPerWeek != null
                ? volumeByMuscle.map((v) => ({
                    muscle: v.muscle,
                    exposuresPerWeek: Math.round(weeklyExposures(v.workoutIds.length, sessionsPerWeek, workouts.length) * 10) / 10,
                }))
                : null;

            const result = {
                workouts: planned.map((w) => ({ id: w.id, name: w.name, exerciseCount: w.exercises.length })),
                volumeByMuscle,
                singlePointsOfFailure: singlePoints,
                estimatedSessionsPerWeek: sessionsPerWeek,
                estimatedWeeklyExposures: exposures,
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        }
    );

    server.registerTool(
        "get_training_status",
        {
            title: "Get Training Status",
            description:
                "What the user's training actually looked like recently, per target muscle, in sets: last 7 days, last 72h (still recovering), and the weekly average of the previous 4 weeks (null when there is not enough history). Compared with the active program's planned sets per cycle and the profile's days per week. Use it for weekly reviews and before changing volume.",
            inputSchema: z.object({}),
        },
        async () => {
            const userId = requireAuth();
            const now = Date.now();
            const windowStart = new Date(now - (EXECUTED_VOLUME_BASELINE_WEEKS + 1) * 7 * DAY_MS);

            const [sessions, firstSession, lastSession, profile, program] = await Promise.all([
                prisma.workoutSession.findMany({
                    where: { userId, completedAt: { gte: windowStart } },
                    select: {
                        completedAt: true,
                        trackingMode: true,
                        sessionSet: {
                            select: { excludedFromRecords: true, exercise: { select: { targetMuscle: true } } },
                        },
                    },
                }),
                prisma.workoutSession.findFirst({
                    where: { userId, completedAt: { not: null } },
                    orderBy: { completedAt: "asc" },
                    select: { completedAt: true },
                }),
                prisma.workoutSession.findFirst({
                    where: { userId, completedAt: { not: null } },
                    orderBy: { completedAt: "desc" },
                    select: { completedAt: true },
                }),
                prisma.athleteProfile.findUnique({ where: { userId }, select: { daysPerWeek: true } }),
                prisma.program.findFirst({
                    where: { userId, isActive: true },
                    select: {
                        id: true,
                        name: true,
                        programWorkout: {
                            orderBy: { orderIndex: "asc" },
                            select: {
                                workout: {
                                    select: {
                                        id: true,
                                        name: true,
                                        workoutExercise: {
                                            select: { targetSets: true, exercise: { select: { targetMuscle: true } } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                }),
            ]);

            const plannedWorkouts = (program?.programWorkout ?? []).map(({ workout }) => ({
                id: workout.id,
                name: workout.name,
                exercises: workout.workoutExercise.map((we) => ({
                    targetSets: we.targetSets,
                    targetMuscle: we.exercise.targetMuscle,
                })),
            }));
            const planned = summarizePlannedVolume(plannedWorkouts);
            const plannedByMuscle = new Map(planned.map((p) => [p.muscle, p]));
            const singlePoints = findSinglePointMuscles(planned, plannedWorkouts.length).map((p) => p.muscle);

            const executed = summarizeExecutedVolume(
                sessions.map((session) => ({
                    completedAt: session.completedAt!,
                    trackingMode: session.trackingMode,
                    sets: session.sessionSet.map((set) => ({
                        targetMuscle: set.exercise.targetMuscle,
                        excludedFromRecords: set.excludedFromRecords,
                    })),
                })),
                { now, historyStart: firstSession?.completedAt ?? null, plannedMuscles: planned.map((p) => p.muscle) },
            );

            const result = {
                sessionsLast7d: executed.sessionsLast7d,
                sessionsPerWeekBefore: executed.sessionsPerWeekBefore,
                baselineWeeks: executed.weeksBefore,
                targetDaysPerWeek: profile?.daysPerWeek ?? null,
                daysSinceLastSession: lastSession?.completedAt
                    ? Math.floor((now - lastSession.completedAt.getTime()) / DAY_MS)
                    : null,
                activeProgram: program
                    ? { id: program.id, name: program.name, workoutsInCycle: plannedWorkouts.length }
                    : null,
                muscles: executed.muscles.map((m) => {
                    const plan = plannedByMuscle.get(m.muscle);
                    return {
                        ...m,
                        plannedSetsPerCycle: plan?.sets ?? null,
                        plannedInWorkouts: plan?.workoutIds.length ?? 0,
                        singlePointOfFailure: singlePoints.includes(m.muscle),
                    };
                }),
                notes: [
                    "Sets count only each exercise's target muscle, as in the planned volume.",
                    "plannedSetsPerCycle is for one full pass through the program, not per week.",
                ],
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        }
    );
}
