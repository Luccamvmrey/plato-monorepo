import { Plus, Sparkles, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet.tsx";
import { Button } from "@/components/ui/button.tsx";
import type { useWarmupEditor } from "@/features/workouts/hooks/useWarmupEditor.ts";
import { UNITS } from "@/core/constants/units.ts";

type WarmupSheetProps = {
    exerciseName: string;
    editor: ReturnType<typeof useWarmupEditor>;
};

const CELL = "h-11 w-full rounded-md bg-muted border border-border text-center text-[16px] font-medium tabular-nums focus:outline-none focus:border-primary";

/**
 * Aquecimento em sheet própria, fora do card de trabalho: ele não conta como série,
 * e misturar as linhas no card faria o set 1 parecer o terceiro.
 */
const WarmupSheet = ({ exerciseName, editor }: WarmupSheetProps) => (
    <Sheet open={editor.isOpen} onOpenChange={(next) => !next && editor.close()}>
        <SheetContent
            side="bottom"
            className="rounded-t-2xl p-0 gap-4 max-h-[85dvh]"
            onOpenAutoFocus={(e) => e.preventDefault()}
        >
            <SheetHeader className="px-6 pt-6 pr-12">
                <SheetTitle className="text-[17px] font-semibold tracking-[-0.02em]">Aquecimento</SheetTitle>
                <SheetDescription className="text-[13px]">
                    {exerciseName} · não entra em volume nem em recordes
                </SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-2 px-6 overflow-y-auto">
                <div className="grid grid-cols-[1fr_1fr_44px] gap-2 text-[13px] text-muted-foreground text-center">
                    <span>Carga ({UNITS.WEIGHT})</span>
                    <span>Reps</span>
                    <span />
                </div>
                {editor.rows.map((row, index) => (
                    <div key={index} className="grid grid-cols-[1fr_1fr_44px] gap-2 items-center">
                        <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Carga do aquecimento ${index + 1}`}
                            placeholder="—"
                            value={row.weight}
                            onChange={(e) => editor.updateRow(index, { weight: e.target.value })}
                            className={CELL}
                        />
                        <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Repetições do aquecimento ${index + 1}`}
                            value={row.reps}
                            onChange={(e) => editor.updateRow(index, { reps: e.target.value })}
                            className={CELL}
                        />
                        <button
                            type="button"
                            aria-label={`Remover aquecimento ${index + 1}`}
                            onClick={() => editor.removeRow(index)}
                            className="size-11 flex items-center justify-center text-muted-foreground"
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                ))}

                <div className="flex gap-2 pt-1">
                    <button
                        type="button"
                        onClick={editor.addRow}
                        disabled={editor.rows.length >= 10}
                        className="h-10 px-3 rounded-full bg-muted/60 text-[13px] flex items-center gap-1.5 disabled:opacity-40"
                    >
                        <Plus className="size-4" />
                        Série
                    </button>
                    {editor.canSuggest && (
                        <button
                            type="button"
                            onClick={editor.suggest}
                            className="h-10 px-3 rounded-full bg-muted/60 text-[13px] text-muted-foreground flex items-center gap-1.5"
                        >
                            <Sparkles className="size-4" />
                            Sugerir rampa
                        </button>
                    )}
                </div>
            </div>

            <div className="px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <Button className="w-full h-12 rounded-lg font-medium" onClick={editor.save} disabled={editor.isSaving}>
                    {editor.rows.length === 0 ? "Remover aquecimento" : "Salvar aquecimento"}
                </Button>
            </div>
        </SheetContent>
    </Sheet>
);

export default WarmupSheet;
