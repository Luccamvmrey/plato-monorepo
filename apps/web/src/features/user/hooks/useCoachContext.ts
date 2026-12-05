import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/core/api";
import type {
    CoachNoteCategory,
    Equipment,
    ExperienceLevel,
    TrainingGoal,
} from "@plato/database/generated/prisma/enums";
import { EQUIPMENT_LABEL } from "@/features/workouts/utils/movement";
import {
    COACH_AUTONOMY_OPTIONS,
    COACH_NOTE_CATEGORY_LABEL,
    EXPERIENCE_LABEL,
    TRAINING_GOAL_LABEL,
    formatDaysPerWeek,
    formatSessionMinutes,
    type CoachAutonomyLevel,
} from "../coach-labels";

interface CoachContextResponse {
    profile: {
        goal: TrainingGoal | null;
        experience: ExperienceLevel | null;
        daysPerWeek: number | null;
        sessionMinutesMin: number | null;
        sessionMinutesMax: number | null;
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
    autonomy: CoachAutonomyLevel;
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

const QUERY_KEY = ["coach-context"];

/**
 * O que o coach (LLM via MCP) sabe sobre a pessoa, já em texto de tela, e quanto ele
 * pode mudar sozinho. Campo não informado não vira linha: "Objetivo: —" diria que
 * existe um valor vazio gravado.
 */
export const useCoachContext = () => {
    const queryClient = useQueryClient();
    const { data } = useQuery<CoachContextResponse>({
        queryKey: QUERY_KEY,
        queryFn: async () => (await api.get("/users/coach")).data,
    });

    // Otimista, como o modo de treino: seletor que espera a rede parece travado.
    const autonomyMutation = useMutation({
        mutationFn: async (level: CoachAutonomyLevel) => {
            await api.put("/users/coach/autonomy", { level });
        },
        onMutate: async (level) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEY });
            const previous = queryClient.getQueryData<CoachContextResponse>(QUERY_KEY);
            if (previous) queryClient.setQueryData<CoachContextResponse>(QUERY_KEY, { ...previous, autonomy: level });
            return { previous };
        },
        onError: (_error, _level, context) => {
            queryClient.setQueryData(QUERY_KEY, context?.previous);
        },
    });

    const profile = data?.profile;
    const sessionMinutes = profile ? formatSessionMinutes(profile.sessionMinutesMin, profile.sessionMinutesMax) : null;
    const profileRows: CoachProfileRow[] = profile
        ? [
            profile.goal && { label: "Objetivo", value: TRAINING_GOAL_LABEL[profile.goal] },
            profile.experience && { label: "Nível", value: EXPERIENCE_LABEL[profile.experience] },
            profile.daysPerWeek && { label: "Disponibilidade", value: formatDaysPerWeek(profile.daysPerWeek) },
            sessionMinutes && { label: "Duração do treino", value: sessionMinutes },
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

    const autonomy = data?.autonomy;

    return {
        isLoaded: !!data,
        profileRows,
        notes,
        autonomy,
        autonomyDescription: COACH_AUTONOMY_OPTIONS.find((option) => option.value === autonomy)?.description ?? null,
        setAutonomy: autonomyMutation.mutate,
        hasAutonomyError: autonomyMutation.isError,
    };
};
