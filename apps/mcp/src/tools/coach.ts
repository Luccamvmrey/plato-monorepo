import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { CoachNoteCategory, Equipment, ExperienceLevel, prisma, TrainingGoal } from "@plato/database";
import { getActiveProgramState } from "./programs.js";

/** Teto de notas ativas: o contexto inteiro vai em toda conversa, e não pode crescer sem fim. */
export const MAX_ACTIVE_COACH_NOTES = 50;

const DAY_MS = 24 * 60 * 60 * 1000;

const text = (value: unknown) => ({
    content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
});
const error = (message: string) => ({ ...text(message), isError: true });

export function registerCoachTools(server: McpServer, requireAuth: () => number) {
    server.registerTool(
        "get_athlete_context",
        {
            title: "Get Athlete Context",
            description:
                "START HERE. Everything a coach needs before advising: athlete profile (goal, experience, availability, equipment, limitations), active coach notes (injuries, preferences, context remembered from earlier conversations), active program with the next workout, last completed session, latest body weight and logging mode.",
            inputSchema: z.object({}),
        },
        async () => {
            const userId = requireAuth();

            const [user, profile, notes, activeProgram, lastSession, bodyWeight] = await Promise.all([
                prisma.user.findUnique({
                    where: { id: userId },
                    select: { name: true, createdAt: true, trackingMode: true },
                }),
                prisma.athleteProfile.findUnique({ where: { userId } }),
                prisma.coachNote.findMany({
                    where: { userId, archivedAt: null },
                    orderBy: { createdAt: "desc" },
                    include: { exercise: { select: { id: true, name: true } } },
                }),
                getActiveProgramState(userId),
                prisma.workoutSession.findFirst({
                    where: { userId, completedAt: { not: null } },
                    orderBy: { completedAt: "desc" },
                    select: { id: true, completedAt: true, workout: { select: { id: true, name: true } } },
                }),
                prisma.bodyWeightLog.findFirst({
                    where: { userId },
                    orderBy: { measuredAt: "desc" },
                    select: { weight: true, measuredAt: true },
                }),
            ]);

            const daysSinceLastSession = lastSession?.completedAt
                ? Math.floor((Date.now() - lastSession.completedAt.getTime()) / DAY_MS)
                : null;

            return text({
                athlete: {
                    name: user?.name ?? null,
                    memberSince: user?.createdAt ?? null,
                    // SIMPLE = a pessoa só marca a série como feita: sem RPE, peso opcional.
                    loggingMode: user?.trackingMode ?? null,
                },
                profile: profile
                    ? {
                        goal: profile.goal,
                        experience: profile.experience,
                        daysPerWeek: profile.daysPerWeek,
                        sessionMinutes: profile.sessionMinutes,
                        equipment: profile.equipment,
                        limitations: profile.limitations,
                        updatedAt: profile.updatedAt,
                    }
                    : null,
                profileHint: profile
                    ? undefined
                    : "No athlete profile yet. Ask about goal, experience, days per week, session length, equipment and limitations, then save with update_athlete_profile.",
                notes: notes.map((note) => ({
                    id: note.id,
                    category: note.category,
                    content: note.content,
                    exercise: note.exercise,
                    createdAt: note.createdAt,
                })),
                activeProgram: activeProgram
                    ? { id: activeProgram.program.id, name: activeProgram.program.name, next: activeProgram.next, workoutsInCycle: activeProgram.cycle.length }
                    : null,
                lastSession: lastSession
                    ? { id: lastSession.id, workout: lastSession.workout, completedAt: lastSession.completedAt, daysAgo: daysSinceLastSession }
                    : null,
                bodyWeight,
            });
        }
    );

    server.registerTool(
        "update_athlete_profile",
        {
            title: "Update Athlete Profile",
            description:
                "Save what the user told you about themselves. Partial update: only the fields you send change; send null to clear a field. Only save what the user actually said, never a guess.",
            inputSchema: z.object({
                goal: z.enum(TrainingGoal).nullable().optional().describe("Main training goal"),
                experience: z.enum(ExperienceLevel).nullable().optional().describe("Training experience level"),
                days_per_week: z.number().int().min(1).max(7).nullable().optional().describe("Days per week available to train"),
                session_minutes: z.number().int().min(10).max(240).nullable().optional().describe("Typical session length in minutes"),
                equipment: z.array(z.enum(Equipment)).optional().describe("Equipment available. Replaces the whole list; empty list = not informed"),
                limitations: z.string().max(300).nullable().optional().describe("Short summary of physical limitations. Details of an injury go in add_coach_note (INJURY)"),
            }),
        },
        async ({ goal, experience, days_per_week, session_minutes, equipment, limitations }) => {
            const userId = requireAuth();

            const data = {
                ...(goal !== undefined ? { goal } : {}),
                ...(experience !== undefined ? { experience } : {}),
                ...(days_per_week !== undefined ? { daysPerWeek: days_per_week } : {}),
                ...(session_minutes !== undefined ? { sessionMinutes: session_minutes } : {}),
                ...(equipment !== undefined ? { equipment: [...new Set(equipment)] } : {}),
                ...(limitations !== undefined ? { limitations: limitations?.trim() || null } : {}),
            };

            if (Object.keys(data).length === 0) return error("Nothing to update: send at least one field.");

            const profile = await prisma.athleteProfile.upsert({
                where: { userId },
                create: { userId, ...data },
                update: data,
            });

            return text(profile);
        }
    );

    server.registerTool(
        "add_coach_note",
        {
            title: "Add Coach Note",
            description:
                `Remember something for future conversations: an injury or pain, a preference, a goal, or context about the user's life that affects training. One fact per note, written so it makes sense out of context. Ask before saving anything sensitive. At most ${MAX_ACTIVE_COACH_NOTES} active notes; archive outdated ones with archive_coach_note.`,
            inputSchema: z.object({
                category: z.enum(CoachNoteCategory).describe("INJURY, PREFERENCE, GOAL, CONTEXT or OTHER"),
                content: z.string().trim().min(1).max(500).describe("The note, in the user's language"),
                exercise_id: z.number().int().optional().describe("Exercise this note is about, if any"),
            }),
        },
        async ({ category, content, exercise_id }) => {
            const userId = requireAuth();

            const activeCount = await prisma.coachNote.count({ where: { userId, archivedAt: null } });
            if (activeCount >= MAX_ACTIVE_COACH_NOTES) {
                return error(`There are already ${MAX_ACTIVE_COACH_NOTES} active notes. Archive outdated ones with archive_coach_note first.`);
            }

            if (exercise_id !== undefined) {
                const exercise = await prisma.exercise.findUnique({ where: { id: exercise_id }, select: { id: true } });
                if (!exercise) return error(`Exercise ${exercise_id} not found.`);
            }

            const note = await prisma.coachNote.create({
                data: { userId, category, content, exerciseId: exercise_id ?? null },
                include: { exercise: { select: { id: true, name: true } } },
            });

            return text(note);
        }
    );

    server.registerTool(
        "archive_coach_note",
        {
            title: "Archive Coach Note",
            description: "Archive a coach note that no longer applies (injury healed, preference changed). Archived notes stop appearing in get_athlete_context but are kept.",
            inputSchema: z.object({
                note_id: z.number().int().describe("Note ID, from get_athlete_context"),
            }),
        },
        async ({ note_id }) => {
            const userId = requireAuth();

            const { count } = await prisma.coachNote.updateMany({
                where: { id: note_id, userId, archivedAt: null },
                data: { archivedAt: new Date() },
            });

            if (count === 0) return error(`Active note ${note_id} not found.`);

            return text(`Note ${note_id} archived.`);
        }
    );
}
