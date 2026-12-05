import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { prisma } from "@plato/database";
import { analyzeExerciseTrend, type TrendExecution } from "@plato/shared";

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

export function registerProgressionTools(server: McpServer, requireAuth: () => number) {
    server.registerTool(
        "detect_stalls",
        {
            title: "Detect Stalls",
            description:
                "Find exercises that stopped progressing. Each exercise is analyzed within its workout (same scope as the app's load progression). Problems come first, in detail: STALLED (3+ sessions at the same load without gaining reps) and REGRESSING (best estimated 1RM down 5%+ between the oldest and newest third of the window), with what the app will prescribe next time. Progressing exercises come as a compact list.",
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
                        progressing.push({ ...base, e1rmChangePct: preview.e1rmChangePct, workWeight: preview.workWeight });
                        continue;
                    }

                    appHistory ??= await loadWorkoutHistory(userId, workout.id);
                    const trend = analyzeExerciseTrend(executions, {
                        useE1rm: exercise?.loadType === "EXTERNAL",
                        targetReps: planned?.targetReps ?? null,
                        adviceHistory: appHistory.get(exerciseId) ?? [],
                    });
                    problems.push({ ...base, ...trend, loadType: exercise?.loadType ?? null });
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
                insufficientData: insufficient,
                notes: [
                    "e1rm is null for exercises whose load is not purely external (bodyweight, assisted): judge those by stalledSessions only.",
                    "advice is what the app will prescribe in that workout's next session (null when the exercise is no longer in the workout).",
                ],
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        }
    );
}
