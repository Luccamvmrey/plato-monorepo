import type {
    CoachNoteCategory,
    ExperienceLevel,
    TrainingGoal,
} from "@plato/database/generated/prisma/enums";

export const TRAINING_GOAL_LABEL: Record<TrainingGoal, string> = {
    HYPERTROPHY: "Hipertrofia",
    STRENGTH: "Força",
    RECOMPOSITION: "Recomposição corporal",
    GENERAL_FITNESS: "Condicionamento geral",
};

export const EXPERIENCE_LABEL: Record<ExperienceLevel, string> = {
    BEGINNER: "Iniciante",
    INTERMEDIATE: "Intermediário",
    ADVANCED: "Avançado",
};

export const COACH_NOTE_CATEGORY_LABEL: Record<CoachNoteCategory, string> = {
    INJURY: "Lesão",
    PREFERENCE: "Preferência",
    GOAL: "Objetivo",
    CONTEXT: "Contexto",
    OTHER: "Outro",
};

export const formatDaysPerWeek = (days: number): string =>
    `${days} ${days === 1 ? "dia" : "dias"} por semana`;

export type CoachAutonomyLevel = "ASK" | "ADJUST" | "FULL";

/** Ordem do menos para o mais livre: é a ordem do seletor. */
export const COACH_AUTONOMY_OPTIONS: ReadonlyArray<{ value: CoachAutonomyLevel; label: string; description: string }> = [
    {
        value: "ASK",
        label: "Pergunta",
        description: "A IA propõe e só muda seus treinos depois do seu OK. Recados para a próxima sessão ela pode deixar.",
    },
    {
        value: "ADJUST",
        label: "Ajusta",
        description: "A IA ajusta séries, repetições e observações sozinha e te conta o que mudou. Trocar exercício ainda pede OK.",
    },
    {
        value: "FULL",
        label: "Livre",
        description: "A IA também troca exercícios e reorganiza treinos sozinha. Nunca apaga nada e sempre te conta o que mudou.",
    },
];

/** "45–75 min", "até 60 min", "pelo menos 45 min". */
export const formatSessionMinutes = (min: number | null, max: number | null): string | null => {
    if (min && max) return min === max ? `${min} min` : `${min}–${max} min`;
    if (max) return `até ${max} min`;
    if (min) return `pelo menos ${min} min`;
    return null;
};
