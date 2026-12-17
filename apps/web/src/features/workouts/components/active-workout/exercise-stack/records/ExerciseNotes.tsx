import { MessageSquareText, NotebookPen } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet.tsx";
import { useExerciseNotes } from "@/features/workouts/hooks/useExerciseNotes.ts";
import type { ExerciseHistoryMap } from "@/features/workouts/workout.types.ts";

type ExerciseNotesProps = {
    sessionId: number;
    exerciseId: number;
    exerciseName: string;
    observation: string | null;
    history?: ExerciseHistoryMap;
};

const SECTION_LABEL = "text-[13px] font-medium text-muted-foreground";

/**
 * Uma linha no card com a nota mais importante do exercício; o resto abre numa sheet.
 * Fica numa linha de propósito: o card ativo é a âncora do teclado, e cada linha a
 * mais ali dentro empurra o Confirmar para fora da tela com o teclado aberto.
 */
const ExerciseNotes = ({ sessionId, exerciseId, exerciseName, observation, history }: ExerciseNotesProps) => {
    const notes = useExerciseNotes(sessionId, exerciseId, observation, history);

    if (!notes.hasNotes) return null;

    const Icon = notes.isCoachMessage ? MessageSquareText : NotebookPen;

    return (
        <>
            <button
                type="button"
                onClick={notes.open}
                aria-label="Ver notas do exercício"
                className="relative tap-target flex items-center gap-1.5 text-left min-w-0"
            >
                <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                <span className={cn(
                    "text-[12px] leading-snug line-clamp-1 flex-1 min-w-0",
                    notes.isCoachMessage ? "text-foreground" : "text-muted-foreground"
                )}>
                    {notes.preview}
                </span>
                {notes.moreCount > 0 && (
                    <span className="text-[12px] text-muted-foreground tabular-nums shrink-0">+{notes.moreCount}</span>
                )}
            </button>

            <Sheet open={notes.isOpen} onOpenChange={(next) => !next && notes.close()}>
                <SheetContent
                    side="bottom"
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    className="max-h-[85dvh] p-0 gap-0 flex flex-col rounded-t-2xl overflow-hidden pb-[calc(env(safe-area-inset-bottom)+1rem)]"
                >
                    <SheetHeader className="px-6 pt-6 pb-4 pr-12 shrink-0 border-b border-border/50">
                        <SheetTitle className="text-base">{exerciseName}</SheetTitle>
                    <SheetDescription className="sr-only">Observações do plano, do coach e da última vez que você fez este exercício.</SheetDescription>
                    </SheetHeader>

                    <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 flex flex-col gap-5">
                        {notes.coachMessage && (
                            <section className="flex flex-col gap-1">
                                <p className={SECTION_LABEL}>Recado do coach para hoje</p>
                                <p className="text-[14px] whitespace-pre-line">{notes.coachMessage}</p>
                            </section>
                        )}

                        {notes.planObservation && (
                            <section className="flex flex-col gap-1">
                                <p className={SECTION_LABEL}>Observação do treino</p>
                                <p className="text-[14px] whitespace-pre-line">{notes.planObservation}</p>
                            </section>
                        )}

                        {notes.pastComments.length > 0 && (
                            <section className="flex flex-col gap-1">
                                <p className={SECTION_LABEL}>Suas anotações</p>
                                <ul className="flex flex-col">
                                    {notes.pastComments.map((comment, index) => (
                                        <li key={index} className="py-2 border-t border-border first:border-t-0">
                                            <p className="text-[13px] text-muted-foreground">{comment.date}</p>
                                            <p className="text-[14px] whitespace-pre-line">{comment.text}</p>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
};

export default ExerciseNotes;
