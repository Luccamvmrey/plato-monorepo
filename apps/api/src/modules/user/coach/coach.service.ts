import prisma, { type CoachAutonomy } from "@plato/database";
import { AppError } from "../../../shared/error/AppError";

/**
 * O que o coach (LLM via MCP) sabe sobre a pessoa, para ela conferir no Perfil.
 * Só leitura: quem escreve é o MCP. Notas arquivadas ficam de fora, como no
 * `get_athlete_context`, para o app mostrar exatamente o que a LLM recebe.
 */
const getContext = async (userId: number) => {
    const [profile, notes] = await Promise.all([
        prisma.athleteProfile.findUnique({
            where: { userId },
            select: {
                goal: true,
                experience: true,
                daysPerWeek: true,
                sessionMinutesMin: true,
                sessionMinutesMax: true,
                onboarding: true,
                coachAutonomy: true,
                equipment: true,
                limitations: true,
                updatedAt: true,
            },
        }),
        prisma.coachNote.findMany({
            where: { userId, archivedAt: null },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                category: true,
                content: true,
                createdAt: true,
                exercise: { select: { id: true, name: true } },
            },
        }),
    ]);

    // Sem perfil a autonomia é o padrão do banco: o app mostra o seletor mesmo assim.
    return { profile, notes, autonomy: profile?.coachAutonomy ?? "ASK" };
}

/**
 * Quanto o coach pode mudar sem pedir. Só o app escreve este campo: o MCP lê, e a IA
 * não tem como se dar mais permissão.
 */
const setAutonomy = async (userId: number, level: CoachAutonomy) => {
    const profile = await prisma.athleteProfile.upsert({
        where: { userId },
        create: { userId, coachAutonomy: level },
        update: { coachAutonomy: level },
        select: { coachAutonomy: true },
    });

    return { autonomy: profile.coachAutonomy };
}

/**
 * Recados do coach para a sessão: ativos, do treino dela, e criados depois da última
 * sessão CONCLUÍDA desse treino (sem contar a própria). Concluir é o que entrega o
 * recado. Mesma regra de `findPendingCoachMessages` no MCP.
 */
const getMessagesForSession = async (userId: number, workoutSessionId: number) => {
    const session = await prisma.workoutSession.findFirst({
        where: { id: workoutSessionId, userId },
        select: { id: true, workoutId: true },
    });
    if (!session) throw new AppError("Workout session not found", 404);

    const lastCompleted = await prisma.workoutSession.findFirst({
        where: { userId, workoutId: session.workoutId, completedAt: { not: null }, id: { not: session.id } },
        orderBy: { completedAt: "desc" },
        select: { completedAt: true },
    });

    return prisma.coachMessage.findMany({
        where: {
            userId,
            workoutId: session.workoutId,
            archivedAt: null,
            ...(lastCompleted?.completedAt ? { createdAt: { gt: lastCompleted.completedAt } } : {}),
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, content: true, exerciseId: true, createdAt: true },
    });
}

export { getContext, setAutonomy, getMessagesForSession };
