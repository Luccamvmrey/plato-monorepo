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
        label: "Pergunta antes",
        description: "Propõe e só muda seus treinos depois do seu OK.",
    },
    {
        value: "ADJUST",
        label: "Ajusta sozinha",
        description: "Muda séries, repetições e observações e te conta. Trocar exercício ainda pede OK.",
    },
    {
        value: "FULL",
        label: "Livre",
        description: "Também troca exercícios e reorganiza treinos. Nunca apaga nada e sempre te conta.",
    },
];

/** "45–75 min", "até 60 min", "pelo menos 45 min". */
export const formatSessionMinutes = (min: number | null, max: number | null): string | null => {
    if (min && max) return min === max ? `${min} min` : `${min}–${max} min`;
    if (max) return `até ${max} min`;
    if (min) return `pelo menos ${min} min`;
    return null;
};
