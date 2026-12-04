import prisma from "@plato/database";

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
                sessionMinutes: true,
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

    return { profile, notes };
}

export { getContext };
