import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { prisma } from "@plato/database";
import { DIGEST_SESSION_SELECT, bestSet, digestSession, setE1rm } from "../coach/session-digest.js";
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
    summarizeSkips,
    summarizeWeighIns,
} from "@plato/shared";

/** Acima disso (fração da carga total anterior), a comparação provavelmente não é de igual para igual. */
const MAX_PLAUSIBLE_LOAD_CHANGE = 0.3;

const DAY_MS = 24 * 60 * 60 * 1000;

export function registerAnalysisTools(server: McpServer, requireAuth: () => number) {
    server.registerTool(
        "analyze_session",
        {
            title: "Analyze Session",
            description:
                "Debrief of one session in a single call: duration, volume, average RPE; per exercise the sets, best set, estimated 1RM, the plan and its observation, the user's comments and whether it was skipped; and the change against the previous completed session of the same workout (best set and e1RM before vs now).",
            inputSchema: z.object({
                session_id: z.number().describe("Session ID to analyze"),
            }),
        },
        async ({ session_id }) => {
            const userId = requireAuth();

            const session = await prisma.workoutSession.findFirst({
                where: { id: session_id, userId },
                select: { ...DIGEST_SESSION_SELECT, workoutId: true },
            });

            if (!session) return { content: [{ type: "text" as const, text: "Session not found." }], isError: true };

            const previous = await prisma.workoutSession.findFirst({
                where: {
                    userId,
                    workoutId: session.workoutId,
                    completedAt: { not: null, lt: session.completedAt ?? session.startedAt },
                    id: { not: session.id },
                },
                orderBy: { completedAt: "desc" },
                select: DIGEST_SESSION_SELECT,
            });

            const digest = digestSession(session);
            const valid = session.sessionSet.filter((set) => !set.excludedFromRecords);
            const rpeValues = valid.filter((set) => set.rpe != null).map((set) => set.rpe!);

            const bestOf = (sets: typeof session.sessionSet) => {
                const best = bestSet(sets);
                return best
                    ? { weight: best.actualWeight, bar: best.equipmentWeight || undefined, reps: best.actualReps, rpe: best.rpe, e1rm: setE1rm(best) }
                    : null;
            };

            /**
             * Carga total mudou demais (ou a barra entrou/saiu) de uma sessão para a outra:
             * quase sempre é o jeito de registrar que mudou (por halter × total, com × sem
             * barra), não força. 22 kg por halter contra "40 kg + barra 20" não é regressão.
             */
            const loggingMayDiffer = (now: { weight: number | null; bar?: number }, before: { weight: number | null; bar?: number }) => {
                const totalNow = (now.weight ?? 0) + (now.bar ?? 0);
                const totalBefore = (before.weight ?? 0) + (before.bar ?? 0);
                if (Boolean(now.bar) !== Boolean(before.bar)) return true;
                if (totalNow === 0 || totalBefore === 0) return totalNow !== totalBefore;
                return Math.abs(totalNow - totalBefore) / totalBefore > MAX_PLAUSIBLE_LOAD_CHANGE;
            };

            const exercises = digest.exercises.map((exercise) => {
                const now = bestOf(session.sessionSet.filter((set) => set.exerciseId === exercise.exerciseId));
                const before = previous ? bestOf(previous.sessionSet.filter((set) => set.exerciseId === exercise.exerciseId)) : null;
                const comparable = now && before ? !loggingMayDiffer(now, before) : null;
                return {
                    ...exercise,
                    bestSet: now,
                    vsPrevious: now && before
                        ? {
                            before,
                            loadChange: Math.round(((now.weight ?? 0) + (now.bar ?? 0) - (before.weight ?? 0) - (before.bar ?? 0)) * 10) / 10,
                            repsChange: now.reps - before.reps,
                            e1rmChange: now.e1rm !== null && before.e1rm !== null ? Math.round((now.e1rm - before.e1rm) * 10) / 10 : null,
                            comparable,
                            ...(comparable ? {} : { warning: "Load changed too much between sessions (or the bar appeared/disappeared): the logging convention probably changed (per dumbbell vs total, with vs without bar). Do not read this as a strength change; ask the user." }),
                        }
                        : null,
                };
            });

            const result = {
                ...digest,
                totalVolume: Math.round(calculateTotalVolume(valid)),
                totalSets: valid.length,
                averageRpe: rpeValues.length ? Math.round((rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length) * 10) / 10 : null,
                exercises,
                skippedExercises: exercises.filter((exercise) => exercise.skipped).map((exercise) => exercise.name),
                previousSession: previous ? { id: previous.id, date: digestSession(previous).date } : null,
                notes: [
                    "weight excludes the bar; bar is the bar weight. Total load = weight + bar. loadChange compares totals.",
                    "Sets marked excluded are known-bad entries and are left out of totals, best set and comparison.",
                    "vsPrevious.comparable false means the change is too large to be real progress or regression; trust the warning over the numbers.",
                ],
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
                "What the user's training actually looked like recently, per target muscle, in sets: last 7 days, last 72h (still recovering), and the weekly average of the previous 4 weeks (null when there is not enough history). Compared with the active program's planned sets per cycle and the profile's days per week. Also adherence: exercises the user keeps skipping and how often they weigh in. Use it for weekly reviews and before changing volume.",
            inputSchema: z.object({}),
        },
        async () => {
            const userId = requireAuth();
            const now = Date.now();
            const windowStart = new Date(now - (EXECUTED_VOLUME_BASELINE_WEEKS + 1) * 7 * DAY_MS);

            const [sessions, firstSession, lastSession, profile, program, weighIns] = await Promise.all([
                prisma.workoutSession.findMany({
                    where: { userId, completedAt: { gte: windowStart } },
                    select: {
                        completedAt: true,
                        trackingMode: true,
                        sessionSet: {
                            select: { excludedFromRecords: true, exercise: { select: { targetMuscle: true } } },
                        },
                        // Só o que foi prescrito: exercício adicionado na hora não tem como ser "pulado".
                        sessionExercise: {
                            where: { origin: "PRESCRIBED" },
                            select: { exerciseId: true, skipped: true, exercise: { select: { name: true } } },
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
                prisma.bodyWeightLog.findMany({
                    where: { userId, measuredAt: { gte: windowStart } },
                    select: { measuredAt: true },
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
                adherence: {
                    windowWeeks: EXECUTED_VOLUME_BASELINE_WEEKS + 1,
                    skippedExercises: summarizeSkips(
                        sessions.flatMap((session) => session.sessionExercise.map((entry) => ({
                            exerciseId: entry.exerciseId,
                            name: entry.exercise.name,
                            skipped: entry.skipped,
                        }))),
                    ),
                    weighIns: summarizeWeighIns(weighIns.map((log) => log.measuredAt), { now }),
                },
                notes: [
                    "Sets count only each exercise's target muscle, as in the planned volume.",
                    "adherence.skippedExercises lists only exercises skipped at least once; an exercise skipped often is a candidate to swap or move, not to nag about.",
                    "plannedSetsPerCycle is for one full pass through the program, not per week.",
                ],
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        }
    );
}
