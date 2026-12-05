import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { CoachNoteCategory, Equipment, ExperienceLevel, prisma, TrainingGoal } from "@plato/database";
import { bodyPartsIn, dedupeObservations, mentionsPain } from "@plato/shared";
import { getActiveProgramState } from "./programs.js";
import { findPendingCoachMessages } from "../coach/messages.js";

/** Teto de notas ativas: o contexto inteiro vai em toda conversa, e não pode crescer sem fim. */
export const MAX_ACTIVE_COACH_NOTES = 50;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Janela em que comentário de dor ainda é "recente" para o coach. */
const PAIN_LOOKBACK_DAYS = 28;

/** O que cada nível deixa o coach fazer sem pedir, dito para o modelo. */
const AUTONOMY_RULES = {
    ASK: "Propose every change and wait for the user's explicit OK before changing anything in Plato. Coach messages (leave_coach_message) are allowed without asking.",
    ADJUST: "Without asking, you may change sets, reps and the observation of exercises already in a workout (update_workout_exercise) and leave coach messages. Always tell the user what you changed and why. Swapping exercises, creating, updating or activating workouts and programs still need an explicit OK.",
    FULL: "Without asking, you may also swap exercises and rework workouts (update_workout, update_workout_exercise) and leave coach messages. Never delete anything, never create or activate programs without an OK, and always tell the user exactly what you changed and why.",
} as const;

type InjuryNote = { exerciseId: number | null; content: string };

/**
 * Se uma nota INJURY ativa já cobre a queixa: a nota é do mesmo exercício, ou cita a
 * mesma parte do corpo. Antes uma nota geral cobria qualquer queixa anterior a ela, e
 * uma nota sobre o pulso dava a queixa do ombro por resolvida.
 */
export const isPainCovered = (mention: { exerciseId: number; text: string }, injuryNotes: readonly InjuryNote[]): boolean => {
    const parts = bodyPartsIn(mention.text);
    return injuryNotes.some((note) =>
        note.exerciseId === mention.exerciseId
        || bodyPartsIn(note.content).some((part) => parts.includes(part)));
};

/** Comentários recentes que falam de dor, com a marca de já haver nota de lesão que os cubra. */
async function findRecentPainMentions(userId: number, injuryNotes: readonly InjuryNote[]) {
    const sets = await prisma.sessionSet.findMany({
        where: {
            userObservation: { not: null },
            workoutSession: { userId, completedAt: { gte: new Date(Date.now() - PAIN_LOOKBACK_DAYS * DAY_MS) } },
        },
        orderBy: [{ workoutSessionId: "desc" }, { setNumber: "asc" }],
        select: {
            userObservation: true,
            exercise: { select: { id: true, name: true } },
            workoutSession: { select: { id: true, completedAt: true } },
        },
    });

    const grouped = new Map<string, { sessionId: number; date: Date; exercise: { id: number; name: string }; texts: (string | null)[] }>();
    for (const set of sets) {
        const key = `${set.workoutSession.id}:${set.exercise.id}`;
        const entry = grouped.get(key) ?? { sessionId: set.workoutSession.id, date: set.workoutSession.completedAt!, exercise: set.exercise, texts: [] };
        entry.texts.push(set.userObservation);
        grouped.set(key, entry);
    }

    return [...grouped.values()].flatMap((entry) =>
        dedupeObservations(entry.texts)
            .filter(mentionsPain)
            .map((text) => ({
                date: entry.date,
                sessionId: entry.sessionId,
                exercise: entry.exercise,
                text,
                bodyParts: bodyPartsIn(text),
                coveredByNote: isPainCovered({ exerciseId: entry.exercise.id, text }, injuryNotes),
            })),
    );
}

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

            const [user, profile, notes, activeProgram, lastSession, bodyWeight, pendingMessages] = await Promise.all([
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
                findPendingCoachMessages(userId),
            ]);

            const painMentions = await findRecentPainMentions(
                userId,
                notes.filter((note) => note.category === "INJURY"),
            );
            const autonomy = profile?.coachAutonomy ?? "ASK";
            const onboarding = profile?.onboarding ?? "PENDING";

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
                        sessionMinutesMin: profile.sessionMinutesMin,
                        sessionMinutesMax: profile.sessionMinutesMax,
                        equipment: profile.equipment,
                        limitations: profile.limitations,
                        onboarding,
                        updatedAt: profile.updatedAt,
                    }
                    : null,
                profileHint: onboarding === "PENDING"
                    ? "Onboarding not done. Ask about goal, experience, days per week, session length (min and max), equipment and limitations, save with update_athlete_profile, then set onboarding_status COMPLETE. If the user does not want to answer, set onboarding_status SKIPPED."
                    : onboarding === "SKIPPED"
                        ? "The user chose not to fill in the profile. Do not ask again unless they bring it up; infer from their history instead."
                        : undefined,
                // Definida pela pessoa no app (Perfil). A IA não consegue mudar.
                coachAutonomy: { level: autonomy, rules: AUTONOMY_RULES[autonomy] },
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
                pendingCoachMessages: pendingMessages,
                recentPainMentions: painMentions.slice(0, 8),
                painHint: painMentions.some((mention) => !mention.coveredByNote)
                    ? `Pain mentioned in session comments in the last ${PAIN_LOOKBACK_DAYS} days without a matching INJURY note. Ask the user about it and, if relevant, save it with add_coach_note.`
                    : undefined,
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
                session_minutes_min: z.number().int().min(10).max(240).nullable().optional().describe("Shortest session the user considers worth it, in minutes"),
                session_minutes_max: z.number().int().min(10).max(240).nullable().optional().describe("Longest session the user has time for, in minutes"),
                equipment: z.array(z.enum(Equipment)).optional().describe("Equipment available. Replaces the whole list; empty list = not informed"),
                limitations: z.string().max(300).nullable().optional().describe("Short summary of physical limitations. Details of an injury go in add_coach_note (INJURY)"),
                onboarding_status: z.enum(["COMPLETE", "SKIPPED"]).optional().describe("COMPLETE after the onboarding interview; SKIPPED if the user does not want to answer (they will not be asked again)"),
            }),
        },
        async ({ goal, experience, days_per_week, session_minutes_min, session_minutes_max, equipment, limitations, onboarding_status }) => {
            const userId = requireAuth();

            if (session_minutes_min !== undefined || session_minutes_max !== undefined) {
                const current = await prisma.athleteProfile.findUnique({
                    where: { userId },
                    select: { sessionMinutesMin: true, sessionMinutesMax: true },
                });
                const min = session_minutes_min !== undefined ? session_minutes_min : current?.sessionMinutesMin ?? null;
                const max = session_minutes_max !== undefined ? session_minutes_max : current?.sessionMinutesMax ?? null;
                if (min !== null && max !== null && min > max) {
                    return error(`session_minutes_min (${min}) is greater than session_minutes_max (${max}).`);
                }
            }

            const data = {
                ...(goal !== undefined ? { goal } : {}),
                ...(experience !== undefined ? { experience } : {}),
                ...(days_per_week !== undefined ? { daysPerWeek: days_per_week } : {}),
                ...(session_minutes_min !== undefined ? { sessionMinutesMin: session_minutes_min } : {}),
                ...(session_minutes_max !== undefined ? { sessionMinutesMax: session_minutes_max } : {}),
                ...(equipment !== undefined ? { equipment: [...new Set(equipment)] } : {}),
                ...(limitations !== undefined ? { limitations: limitations?.trim() || null } : {}),
                ...(onboarding_status !== undefined ? { onboarding: onboarding_status } : {}),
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

    server.registerTool(
        "update_coach_note",
        {
            title: "Update Coach Note",
            description: "Rewrite an active coach note when the fact changed but still applies (pain got better, preference refined). Only the fields you send change. For something that no longer applies, use archive_coach_note.",
            inputSchema: z.object({
                note_id: z.number().int().describe("Note ID, from get_athlete_context"),
                content: z.string().trim().min(1).max(500).optional().describe("New text of the note"),
                category: z.enum(CoachNoteCategory).optional(),
                exercise_id: z.number().int().nullable().optional().describe("Exercise the note is about; null to unlink"),
            }),
        },
        async ({ note_id, content, category, exercise_id }) => {
            const userId = requireAuth();

            const data = {
                ...(content !== undefined ? { content } : {}),
                ...(category !== undefined ? { category } : {}),
                ...(exercise_id !== undefined ? { exerciseId: exercise_id } : {}),
            };
            if (Object.keys(data).length === 0) return error("Nothing to update: send content, category or exercise_id.");

            if (exercise_id) {
                const exercise = await prisma.exercise.findUnique({ where: { id: exercise_id }, select: { id: true } });
                if (!exercise) return error(`Exercise ${exercise_id} not found.`);
            }

            const { count } = await prisma.coachNote.updateMany({ where: { id: note_id, userId, archivedAt: null }, data });
            if (count === 0) return error(`Active note ${note_id} not found.`);

            const note = await prisma.coachNote.findUnique({
                where: { id: note_id },
                include: { exercise: { select: { id: true, name: true } } },
            });
            return text(note);
        }
    );

    server.registerTool(
        "leave_coach_message",
        {
            title: "Leave Coach Message",
            description:
                "Leave a short message the user sees in the app when they open the next session of a workout, like a trainer's note on the clipboard: what to focus on, a load cue, a warning about pain. With exercise_id it shows on that exercise; without it, at the top of the session. Without workout_id, goes to the next workout of the active program. A new message replaces the previous one for the same workout and exercise. Delivered (hidden) once that workout's next session is completed. Allowed at any autonomy level.",
            inputSchema: z.object({
                content: z.string().trim().min(1).max(280).describe("The message, in the user's language. Short: it is read between sets"),
                workout_id: z.number().int().optional().describe("Workout ID. Leave empty for the active program's next workout"),
                exercise_id: z.number().int().optional().describe("Exercise of that workout the message is about"),
            }),
        },
        async ({ content, workout_id, exercise_id }) => {
            const userId = requireAuth();

            let workoutId = workout_id ?? null;
            if (workoutId === null) {
                const state = await getActiveProgramState(userId);
                if (!state?.next) return error("No active program with workouts. Pass workout_id.");
                workoutId = state.next.workoutId;
            }

            const workout = await prisma.workout.findFirst({
                where: { id: workoutId, userId },
                select: { id: true, name: true, workoutExercise: { select: { exerciseId: true } } },
            });
            if (!workout) return error(`Workout ${workoutId} not found.`);
            if (exercise_id !== undefined && !workout.workoutExercise.some((we) => we.exerciseId === exercise_id)) {
                return error(`Exercise ${exercise_id} is not in workout ${workout.id} (${workout.name}).`);
            }

            const message = await prisma.$transaction(async (tx) => {
                await tx.coachMessage.updateMany({
                    where: { userId, workoutId: workout.id, exerciseId: exercise_id ?? null, archivedAt: null },
                    data: { archivedAt: new Date() },
                });
                return tx.coachMessage.create({
                    data: { userId, workoutId: workout.id, exerciseId: exercise_id ?? null, content },
                    select: { id: true, content: true, createdAt: true, exercise: { select: { id: true, name: true } } },
                });
            });

            return text({ ...message, workout: { id: workout.id, name: workout.name }, shownIn: "next session of this workout" });
        }
    );

    server.registerTool(
        "search_observations",
        {
            title: "Search Observations",
            description:
                "Search the comments the user wrote on their sets (pain, gym conditions, how an exercise felt). Accent- and case-insensitive. Use pain_only to find every mention of pain or discomfort, e.g. to check whether a shoulder complaint is recurring.",
            inputSchema: z.object({
                query: z.string().trim().min(2).optional().describe("Text to look for, e.g. 'ombro'"),
                pain_only: z.boolean().optional().describe("Only comments that mention pain, discomfort or injury"),
                exercise_id: z.number().int().optional(),
                since_days: z.number().int().min(1).max(365).optional().describe("How far back to look (default 90)"),
            }),
        },
        async ({ query, pain_only, exercise_id, since_days }) => {
            const userId = requireAuth();
            const sinceDays = since_days ?? 90;

            const sets = await prisma.sessionSet.findMany({
                where: {
                    userObservation: { not: null },
                    ...(exercise_id ? { exerciseId: exercise_id } : {}),
                    workoutSession: { userId, completedAt: { gte: new Date(Date.now() - sinceDays * DAY_MS) } },
                },
                orderBy: [{ workoutSessionId: "desc" }, { setNumber: "asc" }],
                select: {
                    userObservation: true,
                    exercise: { select: { id: true, name: true } },
                    workoutSession: { select: { id: true, completedAt: true, workout: { select: { name: true } } } },
                },
            });

            const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
            const needle = query ? normalize(query) : null;

            const grouped = new Map<string, { sessionId: number; date: Date; workout: string; exercise: { id: number; name: string }; texts: (string | null)[] }>();
            for (const set of sets) {
                const key = `${set.workoutSession.id}:${set.exercise.id}`;
                const entry = grouped.get(key) ?? {
                    sessionId: set.workoutSession.id,
                    date: set.workoutSession.completedAt!,
                    workout: set.workoutSession.workout.name,
                    exercise: set.exercise,
                    texts: [],
                };
                entry.texts.push(set.userObservation);
                grouped.set(key, entry);
            }

            const matches = [...grouped.values()].flatMap(({ texts, ...entry }) =>
                dedupeObservations(texts)
                    .filter((comment) => !needle || normalize(comment).includes(needle))
                    .filter((comment) => !pain_only || mentionsPain(comment))
                    .map((comment) => ({ ...entry, date: entry.date.toISOString().split("T")[0], text: comment, mentionsPain: mentionsPain(comment) })),
            );

            return text({ sinceDays, total: matches.length, results: matches.slice(0, 50) });
        }
    );
}
