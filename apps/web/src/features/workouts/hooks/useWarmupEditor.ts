import { useState } from "react";
import { useSessionExercises } from "@/features/workouts/hooks/useSessionExercises";
import { parseDecimalPtBr } from "@/core/utils/formatters";
import type { EnrichedExerciseRecord, WarmupSet } from "@/features/workouts/workout.types";

export type WarmupDraftRow = { weight: string; reps: string };

const toRow = (set: WarmupSet): WarmupDraftRow => ({
    weight: set.weight != null ? set.weight.toString().replace(".", ",") : "",
    reps: set.reps.toString(),
});

/** Arredonda para a anilha mais comum: 2,5 kg. */
const roundToPlate = (value: number) => Math.round(value / 2.5) * 2.5;

/** Rampa clássica de hipertrofia: duas aproximações leves, sem cansar antes do trabalho. */
const RAMP = [
    { ratio: 0.5, reps: 10 },
    { ratio: 0.75, reps: 5 },
];

/**
 * Aquecimento do exercício na sessão aberta. Fica num rascunho local enquanto a sheet
 * está aberta e vai inteiro para o servidor ao salvar, porque são poucas linhas.
 */
export const useWarmupEditor = (record: EnrichedExerciseRecord, sessionId: number, workingWeight: number | null) => {
    const { setWarmupMutation } = useSessionExercises(sessionId);
    const [rows, setRows] = useState<WarmupDraftRow[] | null>(null);

    // Sem snapshot não há SessionExercise onde guardar: o aquecimento some em sessão legada.
    const canWarmup = record.sessionExerciseId !== null;
    const canSuggest = workingWeight != null && workingWeight > 0;

    const open = () => setRows(record.warmupSets.length > 0 ? record.warmupSets.map(toRow) : [{ weight: "", reps: "10" }]);
    const close = () => setRows(null);

    const updateRow = (index: number, patch: Partial<WarmupDraftRow>) =>
        setRows((current) => current?.map((row, i) => (i === index ? { ...row, ...patch } : row)) ?? current);

    const removeRow = (index: number) =>
        setRows((current) => current?.filter((_, i) => i !== index) ?? current);

    // A série nova parte da anterior: quase sempre só a carga sobe.
    const addRow = () =>
        setRows((current) => [...(current ?? []), current?.at(-1) ?? { weight: "", reps: "10" }]);

    const suggest = () => {
        if (!canSuggest) return;
        setRows(RAMP.map(({ ratio, reps }) => toRow({ weight: roundToPlate(workingWeight! * ratio), reps })));
    };

    const parsed: WarmupSet[] = (rows ?? [])
        .filter((row) => row.reps.trim() !== "")
        .map((row) => ({
            weight: row.weight.trim() === "" ? null : parseDecimalPtBr(row.weight),
            reps: Math.max(1, parseInt(row.reps, 10) || 1),
        }));

    const save = () => {
        if (!record.sessionExerciseId) return;
        setWarmupMutation.mutate(
            { sessionExerciseId: record.sessionExerciseId, sets: parsed },
            { onSuccess: close }
        );
    };

    return {
        canWarmup,
        canSuggest,
        isOpen: rows !== null,
        rows: rows ?? [],
        open,
        close,
        updateRow,
        removeRow,
        addRow,
        suggest,
        save,
        isSaving: setWarmupMutation.isPending,
    };
};
