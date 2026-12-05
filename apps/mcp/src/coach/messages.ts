import { prisma } from "@plato/database";

/**
 * Recados do coach ainda não entregues: ativos e criados depois da última sessão
 * CONCLUÍDA do treino. Concluir uma sessão do treino é o que "entrega" o recado; nada
 * é gravado para isso (estado derivado). Mesma regra de `coach-message.service` na API.
 */
export async function findPendingCoachMessages(userId: number, workoutIds?: number[]) {
    const messages = await prisma.coachMessage.findMany({
        where: { userId, archivedAt: null, ...(workoutIds ? { workoutId: { in: workoutIds } } : {}) },
        orderBy: { createdAt: "desc" },
        select: {
            id: true,
            content: true,
            createdAt: true,
            workout: { select: { id: true, name: true } },
            exercise: { select: { id: true, name: true } },
        },
    });
    if (messages.length === 0) return [];

    const lastByWorkout = await prisma.workoutSession.groupBy({
        by: ["workoutId"],
        where: { userId, completedAt: { not: null }, workoutId: { in: [...new Set(messages.map((m) => m.workout.id))] } },
        _max: { completedAt: true },
    });
    const lastCompleted = new Map(lastByWorkout.map((row) => [row.workoutId, row._max.completedAt]));

    return messages.filter((message) => {
        const last = lastCompleted.get(message.workout.id);
        return !last || message.createdAt > last;
    });
}
