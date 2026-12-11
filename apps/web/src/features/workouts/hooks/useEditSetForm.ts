import { useState } from "react";
import { parseDecimalPtBr } from "@/core/utils/formatters";
import type { SessionSet } from "@/features/workouts/workout.types";
import type { PendingSetPatch } from "./useEditPendingSet";

const toInput = (value: number | null | undefined) => value != null ? value.toString().replace(".", ",") : "";

/** Campos da sheet de correção. Monta de novo a cada série aberta (key no componente). */
export const useEditSetForm = (log: SessionSet) => {
    const [weight, setWeight] = useState(toInput(log.actualWeight));
    const [reps, setReps] = useState(log.actualReps.toString());
    const [rpe, setRpe] = useState(log.rpe != null ? log.rpe.toString() : "");
    const [equipmentWeight, setEquipmentWeight] = useState(toInput(log.equipmentWeight));

    // Modo simples: peso e RPE podem não existir, e a correção não os inventa.
    const hasWeight = log.actualWeight !== null || weight !== "";
    const hasRpe = log.rpe !== null;
    const hasEquipment = log.equipmentWeight != null && log.equipmentWeight > 0;

    const parsedWeight = weight === "" ? null : parseDecimalPtBr(weight);
    const parsedReps = parseInt(reps, 10);
    const parsedEquipment = equipmentWeight === "" ? 0 : parseDecimalPtBr(equipmentWeight);

    const isValid = Number.isInteger(parsedReps) && parsedReps >= 0
        && (parsedWeight === null ? log.actualWeight === null : Number.isFinite(parsedWeight) && parsedWeight >= 0)
        && (!hasEquipment || (Number.isFinite(parsedEquipment) && parsedEquipment >= 0));

    const toPatch = (): PendingSetPatch => ({
        actualReps: parsedReps,
        actualWeight: parsedWeight,
        ...(hasRpe ? { rpe: Number(rpe) } : {}),
        ...(hasEquipment ? { equipmentWeight: parsedEquipment } : {}),
    });

    return {
        fields: { weight, reps, rpe, equipmentWeight },
        setters: { setWeight, setReps, setRpe, setEquipmentWeight },
        hasWeight,
        hasRpe,
        hasEquipment,
        isValid,
        toPatch,
    };
};
