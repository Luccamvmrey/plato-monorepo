import { useState } from "react";
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { EnrichedExerciseRecord, ExerciseHistoryMap, WorkoutSession } from "@/features/workouts/workout.types.ts";
import ExerciseRecord from "@/features/workouts/components/active-workout/exercise-stack/ExerciseRecord.tsx";
import { useAutoTransition } from "@/features/workouts/hooks/useAutoTransition.ts";
import { useSessionExercises } from "@/features/workouts/hooks/useSessionExercises.ts";
import ExercisePickerSheet from "@/features/workouts/components/active-workout/exercise-stack/ExercisePickerSheet.tsx";
import UpNextRow from "@/features/workouts/components/active-workout/exercise-stack/UpNextRow.tsx";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet.tsx";

type DynamicExerciseStackProps = {
    exerciseStack: EnrichedExerciseRecord[];
    session: WorkoutSession;
    history?: ExerciseHistoryMap;
    setExerciseOrder: (order: number[]) => void;
    addExtraSet: (exerciseId: number) => void;
    /** Maior peso informado na última sessão deste treino, por exercício. */
    lastWeights?: Record<number, number>;
};

const DynamicExerciseStack = ({
    exerciseStack,
    session,
    history,
    setExerciseOrder,
    addExtraSet,
    lastWeights,
}: DynamicExerciseStackProps) => {
    useAutoTransition(exerciseStack);

    const { addExerciseMutation, skipExerciseMutation, isMutating } = useSessionExercises(session.id);
    const [swapCandidateId, setSwapCandidateId] = useState<number | null>(null);
    const [queueOpen, setQueueOpen] = useState(false);

    const hasSnapshot = exerciseStack.some((record) => record.sessionExerciseId !== null);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { delay: 250, tolerance: 5 },
        })
    );

    const pending = exerciseStack.filter((r) => r.status === "PENDING");
    const pendingIds = pending.map((r) => r.exerciseId);

    const activeRecord = exerciseStack.find((r) => r.status === "ACTIVE");
    const canSwap = !!activeRecord && activeRecord.logs.length === 0;

    const swapCandidate = swapCandidateId
        ? exerciseStack.find((r) => r.exerciseId === swapCandidateId)
        : null;

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldOrder = exerciseStack.map((r) => r.exerciseId);
        const oldIdx = oldOrder.indexOf(active.id as number);
        const newIdx = oldOrder.indexOf(over.id as number);

        const newOrder = [...oldOrder];
        newOrder.splice(oldIdx, 1);
        newOrder.splice(newIdx, 0, active.id as number);
        setExerciseOrder(newOrder);
    };

    const handleSwapConfirm = () => {
        if (!swapCandidateId || !activeRecord) return;

        const oldOrder = exerciseStack.map((r) => r.exerciseId);
        const activeIdx = oldOrder.indexOf(activeRecord.exerciseId);
        const candidateIdx = oldOrder.indexOf(swapCandidateId);

        const newOrder = [...oldOrder];
        newOrder.splice(candidateIdx, 1);
        newOrder.splice(activeIdx, 0, swapCandidateId);
        setExerciseOrder(newOrder);
        setSwapCandidateId(null);
        setQueueOpen(false);
    };

    const renderRecord = (record: EnrichedExerciseRecord) => (
        <div key={record.key} id={`exercise-${record.exerciseId}`}>
            <ExerciseRecord
                record={record}
                sessionId={session.id}
                history={history}
                addExtraSet={addExtraSet}
                isChangingPlan={isMutating}
                isSimple={session.trackingMode === "SIMPLE"}
                lastWeight={lastWeights?.[record.exerciseId]}
                onUndoSkip={
                    record.sessionExerciseId !== null
                        ? () => skipExerciseMutation.mutate({
                            sessionExerciseId: record.sessionExerciseId!,
                            skipped: false,
                        })
                        : undefined
                }
                onSwapRequest={
                    canSwap && record.status === "PENDING"
                        ? () => setSwapCandidateId(record.exerciseId)
                        : undefined
                }
            />
        </div>
    );

    // A fila sai da pilha e vira uma linha logo abaixo do exercício ativo; sem ativo
    // (só sobrou fila, caso raro), a linha fecha a lista.
    const visible = exerciseStack.filter((r) => r.status !== "PENDING");
    const activeIndex = visible.findIndex((r) => r.status === "ACTIVE");
    const upNextAt = activeIndex === -1 ? visible.length : activeIndex + 1;

    const addExercise = hasSnapshot && (
        <ExercisePickerSheet
            title="Adicionar à sessão"
            triggerLabel="Adicionar exercício"
            isPending={isMutating}
            onSelect={(exercise) => addExerciseMutation.mutate(exercise.id)}
        />
    );

    if (!exerciseStack.length) {
        return (
            <div className="text-muted-foreground text-center p-4 border rounded-xl border-dashed">
                Nenhum exercício planejado para este treino.
            </div>
        );
    }

    return (
        <>
            <div className="flex flex-col gap-3">
                {/* A chave é `record.key` (id do SessionExercise) e não o exerciseId:
                    com adição ad-hoc o mesmo exercício pode aparecer duas vezes. */}
                {visible.slice(0, upNextAt).map(renderRecord)}
                {pending.length > 0 && <UpNextRow pending={pending} onOpen={() => setQueueOpen(true)} />}
                {visible.slice(upNextAt).map(renderRecord)}
            </div>

            {/* Sem fila, adicionar volta para o fim da lista, onde sempre esteve. */}
            {pending.length === 0 && addExercise}

            <Sheet open={queueOpen} onOpenChange={setQueueOpen}>
                <SheetContent
                    side="bottom"
                    className="rounded-t-2xl p-0 gap-3 max-h-[85dvh]"
                    onOpenAutoFocus={(e) => e.preventDefault()}
                >
                    <SheetHeader className="px-6 pt-6 pr-12">
                        <SheetTitle className="text-[17px] font-semibold tracking-[-0.02em]">A seguir</SheetTitle>
                        <SheetDescription className="text-[13px]">
                            {/* Trocar o ativo só antes da primeira série dele. */}
                            {canSwap
                                ? "Segure e arraste para reordenar. Toque para fazer agora."
                                : "Segure e arraste para reordenar."}
                        </SheetDescription>
                    </SheetHeader>
                    <div className="flex flex-col gap-3 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)] overflow-y-auto">
                        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
                            <SortableContext items={pendingIds} strategy={verticalListSortingStrategy}>
                                <div className="flex flex-col gap-2">
                                    {pending.map(renderRecord)}
                                </div>
                            </SortableContext>
                        </DndContext>
                        {addExercise}
                    </div>
                </SheetContent>
            </Sheet>

            <AlertDialog open={!!swapCandidateId} onOpenChange={() => setSwapCandidateId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Trocar exercício ativo?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Iniciar {swapCandidate?.exercise.name} agora? O exercício atual será movido para a fila.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleSwapConfirm}>Confirmar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
};

export default DynamicExerciseStack;
