import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { prisma } from "@plato/database";
import { analyzeExerciseTrend, getProgressionAdvice, summarizeExecution, type TrendExecution } from "@plato/shared";
import { getActiveProgramState } from "./programs.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Quantas sessões do treino o app usa para prescrever. */
const APP_HISTORY_SESSIONS = 4;

/**
 * Histórico que o APP usa para prescrever a carga de um treino: as últimas 4 sessões
 * concluídas DO TREINO, sem séries `excludedFromRecords`, agrupadas por exercício.
 *
 * Réplica do `where`/`take` de `getExerciseHistoryByWorkout` em
 * `apps/api/src/modules/workout-session/workout-session.service.ts`. Se aquele filtro
 * mudar, este muda junto: o MCP não pode prescrever diferente do que a sessão mostra.
 *
 * @returns Mapa exerciseId → execuções do mais recente para o mais antigo.
 */
export async function loadWorkoutHistory(userId: number, workoutId: number): Promise<Map<number, TrendExecution[]>> {
    const sessions = await prisma.workoutSession.findMany({
        where: { userId, workoutId, completedAt: { not: null } },
        orderBy: { completedAt: "desc" },
        take: APP_HISTORY_SESSIONS,
        select: {
            completedAt: true,
            sessionSet: {
                where: { excludedFromRecords: false },
                orderBy: { setNumber: "asc" },
                select: { exerciseId: true, actualReps: true, actualWeight: true, equipmentWeight: true, rpe: true },
            },
        },
    });

    return groupByExercise(sessions);
}

type RawSession = {
    completedAt: Date | null;
    sessionSet: { exerciseId: number; actualReps: number; actualWeight: number | null; equipmentWeight: number | null; rpe: number | null }[];
};

/** Sessões (mais recente primeiro) → execuções por exercício, na mesma ordem. */
function groupByExercise(sessions: RawSession[]): Map<number, TrendExecution[]> {
    const byExercise = new Map<number, TrendExecution[]>();

    for (const session of sessions) {
        const setsByExercise = new Map<number, TrendExecution["sets"]>();

        for (const set of session.sessionSet) {
            // Sem peso ou sem RPE a série não diz nada sobre progressão. Em sessão FULL
            // isso não acontece; o filtro é só cinto de segurança.
            if (set.actualWeight === null || set.rpe === null) continue;

            const sets = setsByExercise.get(set.exerciseId) ?? [];
            sets.push({ actualWeight: set.actualWeight, actualReps: set.actualReps, rpe: set.rpe, equipmentWeight: set.equipmentWeight });
            setsByExercise.set(set.exerciseId, sets);
        }

        for (const [exerciseId, sets] of setsByExercise) {
            const executions = byExercise.get(exerciseId) ?? [];
            executions.push({ completedAt: session.completedAt!, sets });
            byExercise.set(exerciseId, executions);
        }
    }

    return byExercise;
}

/**
 * As execuções que sustentam o diagnóstico, para a LLM (e a pessoa) conferirem sem abrir
 * o histórico: as da sequência travada mais duas anteriores, do mais recente para trás.
 */
function stallEvidence(executions: TrendExecution[], stalledSessions: number) {
    return executions.slice(0, stalledSessions + 2).flatMap((execution) => {
        const summary = summarizeExecution(execution);
        if (!summary) return [];
        const date = new Date(execution.completedAt).toISOString().split("T")[0];
        return [{
            date,
            workWeight: summary.workWeight,
            ...(summary.equipmentWeight ? { bar: summary.equipmentWeight } : {}),
            setsAtWorkWeight: summary.setsAtWorkWeight,
            minReps: summary.minReps,
            totalReps: summary.totalReps,
            maxRpe: summary.maxRpe,
        }];
    });
}

export function registerProgressionTools(server: McpServer, requireAuth: () => number) {
    server.registerTool(
        "detect_stalls",
        {
            title: "Detect Stalls",
            description:
                "Find exercises that stopped progressing. Each exercise is analyzed within its workout (same scope as the app's load progression). Problems come first, in detail: STALLED (3+ sessions at the same load without gaining reps: neither the lowest set nor the total) and REGRESSING (best estimated 1RM down 5%+ between the oldest and newest third of the window), with what the app will prescribe next time. Progressing exercises (estimated 1RM up) and stable ones (flat or slightly down, not yet a problem) come as compact lists.",
            inputSchema: z.object({
                weeks: z.number().int().min(2).max(16).optional().describe("Window in weeks (default 8)"),
            }),
        },
        async ({ weeks }) => {
            const userId = requireAuth();
            const windowWeeks = weeks ?? 8;

            const sessions = await prisma.workoutSession.findMany({
                where: { userId, completedAt: { gte: new Date(Date.now() - windowWeeks * WEEK_MS) } },
                orderBy: { completedAt: "desc" },
                select: {
                    completedAt: true,
                    workoutId: true,
                    sessionSet: {
                        where: { excludedFromRecords: false },
                        orderBy: { setNumber: "asc" },
                        select: { exerciseId: true, actualReps: true, actualWeight: true, equipmentWeight: true, rpe: true },
                    },
                },
            });

            const sessionsByWorkout = new Map<number, RawSession[]>();
            for (const session of sessions) {
                const list = sessionsByWorkout.get(session.workoutId) ?? [];
                list.push(session);
                sessionsByWorkout.set(session.workoutId, list);
            }

            const workoutIds = [...sessionsByWorkout.keys()];
            const [workouts, exercises] = await Promise.all([
                prisma.workout.findMany({
                    where: { id: { in: workoutIds }, userId },
                    select: { id: true, name: true, isActive: true, workoutExercise: { select: { exerciseId: true, targetReps: true } } },
                }),
                prisma.exercise.findMany({
                    where: { id: { in: [...new Set(sessions.flatMap((s) => s.sessionSet.map((set) => set.exerciseId)))] } },
                    select: { id: true, name: true, loadType: true },
                }),
            ]);
            const exerciseById = new Map(exercises.map((e) => [e.id, e]));

            const problems = [];
            const progressing = [];
            // Sem estagnação nem queda de 5%+, mas também sem subir: não é progresso.
            const stable = [];
            // Exercício que saiu do treino não vai ser prescrito de novo: estagnação dele é
            // história, não ação. Fica numa lista curta, longe dos problemas.
            const notInPlan = [];
            let insufficient = 0;

            for (const workout of workouts) {
                const byExercise = groupByExercise(sessionsByWorkout.get(workout.id) ?? []);
                // Uma query por treino, e só quando algo nele travou: é o histórico exato do app.
                let appHistory: Map<number, TrendExecution[]> | null = null;

                for (const [exerciseId, executions] of byExercise) {
                    const exercise = exerciseById.get(exerciseId);
                    const planned = workout.workoutExercise.find((we) => we.exerciseId === exerciseId);
                    const base = {
                        exercise: { id: exerciseId, name: exercise?.name ?? null },
                        workout: { id: workout.id, name: workout.name, isActive: workout.isActive },
                        inCurrentPlan: Boolean(planned),
                    };

                    const preview = analyzeExerciseTrend(executions, { useE1rm: exercise?.loadType === "EXTERNAL" });

                    if (preview.status === "INSUFFICIENT_DATA") {
                        insufficient++;
                        continue;
                    }
                    if (preview.status === "PROGRESSING") {
                        const entry = { ...base, e1rmChangePct: preview.e1rmChangePct, workWeight: preview.workWeight, workEquipmentWeight: preview.workEquipmentWeight };
                        if (preview.e1rmChangePct !== null && preview.e1rmChangePct <= 0) stable.push(entry);
                        else progressing.push(entry);
                        continue;
                    }
                    if (!planned || !workout.isActive) {
                        notInPlan.push({ ...base, status: preview.status, stalledSessions: preview.stalledSessions, e1rmChangePct: preview.e1rmChangePct });
                        continue;
                    }

                    appHistory ??= await loadWorkoutHistory(userId, workout.id);
                    const trend = analyzeExerciseTrend(executions, {
                        useE1rm: exercise?.loadType === "EXTERNAL",
                        targetReps: planned?.targetReps ?? null,
                        adviceHistory: appHistory.get(exerciseId) ?? [],
                    });
                    problems.push({
                        ...base,
                        ...trend,
                        loadType: exercise?.loadType ?? null,
                        evidence: stallEvidence(executions.filter((execution) => execution.sets.length > 0), trend.stalledSessions),
                    });
                }
            }

            // Regressão antes de estagnação; dentro de cada uma, o que travou há mais tempo.
            problems.sort((a, b) =>
                (a.status === "REGRESSING" ? 0 : 1) - (b.status === "REGRESSING" ? 0 : 1) || b.stalledSessions - a.stalledSessions,
            );

            const result = {
                windowWeeks,
                sessionsInWindow: sessions.length,
                problems,
                progressing,
                stable,
                notInPlan,
                insufficientData: insufficient,
                notes: [
                    "workWeight is the load without the bar, as the app logs and prescribes it; workEquipmentWeight is the bar. Total load = both.",
                    "evidence lists the executions behind each problem, newest first: the stalled run plus two before it. Check it before blaming the user.",
                    "notInPlan: stalled or regressing exercises that are no longer in their workout (or whose workout is inactive). History only, not an action item.",
                    "e1rm is null for exercises whose load is not purely external (bodyweight, assisted): judge those by stalledSessions only.",
                    "advice is what the app will prescribe in that workout's next session (null when the exercise is no longer in the workout). advice.stalledSessions is the app's own count over its recent history of that workout and is the number its reason text uses; the top-level stalledSessions counts over this window. Quote the one that matches the text you cite.",
                    "stable: no stall and no 5%+ drop, but estimated 1RM flat or slightly down. Worth watching, not yet a problem.",
                ],
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        }
    );

    server.registerTool(
        "preview_next_session",
        {
            title: "Preview Next Session",
            description:
                "What the app will prescribe in a workout's next session, exercise by exercise: sets x reps, suggested load, verdict (INCREASE / HOLD / REPEAT / DELOAD / NO_HISTORY) and the one-line reason the app shows. Same numbers the session screen will show. Without workout_id, uses the next workout of the active program.",
            inputSchema: z.object({
                workout_id: z.number().int().positive().optional().describe("Workout ID. Leave empty for the active program's next workout."),
            }),
        },
        async ({ workout_id }) => {
            const userId = requireAuth();

            let workoutId = workout_id ?? null;
            let program: { id: number; name: string; position: number; total: number } | null = null;

            if (workoutId === null) {
                const state = await getActiveProgramState(userId);
                if (!state?.next) {
                    throw new Error(
                        state
                            ? "The active program has no workouts. Pass workout_id."
                            : "No active program. Pass workout_id (see list_workouts).",
                    );
                }
                workoutId = state.next.workoutId;
                program = { id: state.program.id, name: state.program.name, position: state.next.position, total: state.total ?? 0 };
            }

            const workout = await prisma.workout.findFirst({
                where: { id: workoutId, userId },
                select: {
                    id: true,
                    name: true,
                    isActive: true,
                    workoutExercise: {
                        orderBy: { orderIndex: "asc" },
                        select: {
                            exerciseId: true,
                            targetSets: true,
                            targetReps: true,
                            observation: true,
                            groupKey: true,
                            groupType: true,
                            exercise: { select: { name: true, loadType: true } },
                        },
                    },
                },
            });
            if (!workout) throw new Error(`Workout ${workoutId} not found.`);

            const history = await loadWorkoutHistory(userId, workout.id);

            const exercises = workout.workoutExercise.map((we, index) => {
                const executions = history.get(we.exerciseId) ?? [];
                // O primeiro elo de `buildAdviceChain` no card da sessão: a prescrição antes do 1º set.
                const advice = getProgressionAdvice(executions, we.targetReps);

                return {
                    order: index + 1,
                    exercise: { id: we.exerciseId, name: we.exercise.name, loadType: we.exercise.loadType },
                    sets: we.targetSets,
                    targetReps: we.targetReps,
                    repRange: advice.repRange,
                    group: we.groupKey ? we.groupType : null,
                    observation: we.observation,
                    verdict: advice.verdict,
                    suggestedWeight: advice.suggestedWeight,
                    suggestedEquipmentWeight: advice.suggestedEquipmentWeight || null,
                    suggestedReps: advice.suggestedReps,
                    reason: advice.reason,
                    stalledSessions: advice.stalledSessions,
                    lastDoneAt: executions[0]?.completedAt ?? null,
                };
            });

            const result = {
                workout: { id: workout.id, name: workout.name, isActive: workout.isActive },
                program,
                exercises,
                notes: [
                    "suggestedWeight is the load for the first set; inside the session the app adjusts the next sets from what was actually logged.",
                    "History is the last 4 completed sessions of this workout, without sets marked excludedFromRecords, exactly as the app.",
                    "suggestedWeight is actualWeight as the app logs it: for BODYWEIGHT_LOADED it is the added load, for ASSISTED the assistance, for BODYWEIGHT 0.",
                ],
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        }
    );
}
