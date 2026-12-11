import { Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet.tsx";
import { Button } from "@/components/ui/button.tsx";
import { RpeSelector } from "../../components/RpeSelector";
import { useEditSetForm } from "@/features/workouts/hooks/useEditSetForm.ts";
import type { PendingSetPatch } from "@/features/workouts/hooks/useEditPendingSet.ts";
import type { SessionSet } from "@/features/workouts/workout.types.ts";
import { UNITS } from "@/core/constants/units.ts";

type EditSetSheetProps = {
    exerciseName: string;
    /** Série em correção. `null` mantém a sheet fechada. */
    log: SessionSet | null;
    onClose: () => void;
    onSave: (patch: PendingSetPatch) => void;
    onRemove: () => void;
};

const FIELD_LABEL = "text-[13px] text-muted-foreground text-center";

/** O formulário monta com a série aberta: `key` garante campos novos a cada série. */
const EditSetForm = ({ log, onSave, onRemove }: { log: SessionSet } & Pick<EditSetSheetProps, "onSave" | "onRemove">) => {
    const { fields, setters, hasWeight, hasRpe, hasEquipment, isValid, toPatch } = useEditSetForm(log);

    return (
        <div className="flex flex-col gap-4 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <div className="flex gap-3">
                {hasWeight && (
                    <label className="flex-1 min-w-0 flex flex-col gap-1">
                        <span className={FIELD_LABEL}>Carga ({UNITS.WEIGHT})</span>
                        <input
                            type="text"
                            inputMode="decimal"
                            value={fields.weight}
                            onChange={(e) => setters.setWeight(e.target.value)}
                            className="input-workout"
                        />
                    </label>
                )}
                <label className="flex-1 min-w-0 flex flex-col gap-1">
                    <span className={FIELD_LABEL}>Reps</span>
                    <input
                        type="text"
                        inputMode="numeric"
                        value={fields.reps}
                        onChange={(e) => setters.setReps(e.target.value)}
                        className="input-workout"
                    />
                </label>
            </div>

            {hasEquipment && (
                <label className="flex items-center justify-between gap-3 h-11 px-3 rounded-md bg-muted/50">
                    <span className="text-[13px] text-muted-foreground">Peso da barra</span>
                    <input
                        type="text"
                        inputMode="decimal"
                        value={fields.equipmentWeight}
                        onChange={(e) => setters.setEquipmentWeight(e.target.value)}
                        className="w-16 h-8 rounded-md bg-muted border border-border text-center text-[16px] font-medium tabular-nums focus:outline-none focus:border-primary"
                    />
                </label>
            )}

            {hasRpe && (
                <div className="flex flex-col gap-1">
                    <span className="text-[13px] text-muted-foreground">Esforço (RPE)</span>
                    <RpeSelector value={fields.rpe} onChange={setters.setRpe} />
                </div>
            )}

            <Button className="h-12 rounded-lg font-medium" disabled={!isValid} onClick={() => onSave(toPatch())}>
                Salvar correção
            </Button>
            <button
                type="button"
                onClick={onRemove}
                className="self-center flex items-center gap-1.5 h-11 px-4 text-[14px] text-destructive"
            >
                <Trash2 className="size-4" />
                Apagar {UNITS.SINGLE_SET.toLowerCase()}
            </button>
        </div>
    );
};

/**
 * Correção de uma série já registrada, com o treino aberto. Erro de digitação
 * acontece no meio do treino, e antes só dava para desfazer a última série.
 */
const EditSetSheet = ({ exerciseName, log, onClose, onSave, onRemove }: EditSetSheetProps) => (
    <Sheet open={!!log} onOpenChange={(next) => !next && onClose()}>
        <SheetContent
            side="bottom"
            className="rounded-t-2xl p-0 gap-4"
            onOpenAutoFocus={(e) => e.preventDefault()}
        >
            <SheetHeader className="px-6 pt-6 pr-12">
                <SheetTitle className="text-[17px] font-semibold tracking-[-0.02em]">
                    Corrigir {UNITS.SINGLE_SET.toLowerCase()} {log?.setNumber}
                </SheetTitle>
                <SheetDescription className="text-[13px]">{exerciseName}</SheetDescription>
            </SheetHeader>
            {log && <EditSetForm key={log.id} log={log} onSave={onSave} onRemove={onRemove} />}
        </SheetContent>
    </Sheet>
);

export default EditSetSheet;
