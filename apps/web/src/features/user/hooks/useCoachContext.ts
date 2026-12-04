import { useQuery } from "@tanstack/react-query";
import api from "@/core/api";
import type {
    CoachNoteCategory,
    Equipment,
    ExperienceLevel,
    TrainingGoal,
} from "@plato/database/generated/prisma/enums";
import { EQUIPMENT_LABEL } from "@/features/workouts/utils/movement";
import {
    COACH_NOTE_CATEGORY_LABEL,
    EXPERIENCE_LABEL,
    TRAINING_GOAL_LABEL,
    formatDaysPerWeek,
} from "../coach-labels";

interface CoachContextResponse {
    profile: {
        goal: TrainingGoal | null;
        experience: ExperienceLevel | null;
        daysPerWeek: number | null;
        sessionMinutes: number | null;
        equipment: Equipment[];
        limitations: string | null;
        updatedAt: string;
    } | null;
    notes: Array<{
        id: number;
        category: CoachNoteCategory;
        content: string;
        createdAt: string;
        exercise: { id: number; name: string } | null;
    }>;
}

export interface CoachProfileRow {
    label: string;
    value: string;
}

export interface CoachNoteItem {
    id: number;
    category: string;
    content: string;
    exerciseName: string | null;
}

/**
 * O que o coach (LLM via MCP) sabe sobre a pessoa, já em texto de tela. Campo não
 * informado não vira linha: "Objetivo: —" diria que existe um valor vazio gravado.
 */
export const useCoachContext = () => {
    const { data } = useQuery<CoachContextResponse>({
        queryKey: ["coach-context"],
        queryFn: async () => (await api.get("/users/coach")).data,
    });

    const profile = data?.profile;
    const profileRows: CoachProfileRow[] = profile
        ? [
            profile.goal && { label: "Objetivo", value: TRAINING_GOAL_LABEL[profile.goal] },
            profile.experience && { label: "Nível", value: EXPERIENCE_LABEL[profile.experience] },
            profile.daysPerWeek && { label: "Disponibilidade", value: formatDaysPerWeek(profile.daysPerWeek) },
            profile.sessionMinutes && { label: "Duração do treino", value: `${profile.sessionMinutes} min` },
            profile.equipment.length > 0 && {
                label: "Equipamento",
                value: profile.equipment.map((item) => EQUIPMENT_LABEL[item] ?? item).join(", "),
            },
            profile.limitations && { label: "Limitações", value: profile.limitations },
        ].filter((row): row is CoachProfileRow => Boolean(row))
        : [];

    const notes: CoachNoteItem[] = (data?.notes ?? []).map((note) => ({
        id: note.id,
        category: COACH_NOTE_CATEGORY_LABEL[note.category],
        content: note.content,
        exerciseName: note.exercise?.name ?? null,
    }));

    return {
        profileRows,
        notes,
        // Quem nunca conectou uma IA não tem nada aqui; o card só aparece com conteúdo.
        hasContent: profileRows.length > 0 || notes.length > 0,
    };
};
