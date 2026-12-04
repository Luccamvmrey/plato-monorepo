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
