import { motion } from "framer-motion";
import { ArrowLeftRight, Dumbbell, Loader2, NotebookPen, SkipForward, ThermometerSun } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { useActiveExerciseCardLogic } from "@/features/workouts/hooks/useActiveExerciseCardLogic.ts";
import { useActiveSetInput } from "@/features/workouts/hooks/useActiveSetInput.ts";
import { CompletedSetRow } from "./CompletedSetRow";
import { useSetRewards } from "@/features/workouts/hooks/useSetRewards";
import { RpeSelector } from "../../components/RpeSelector";
import { ProgressionChip } from "../../components/ProgressionChip";
import SessionGroupBadge from "../../components/SessionGroupBadge";
import ExerciseNotes from "./ExerciseNotes";
import ExerciseActionBar, { type ExerciseAction } from "./ExerciseActionBar";
import EditSetSheet from "./EditSetSheet";
import WarmupSheet from "./WarmupSheet";
import WarmupSummary from "./WarmupSummary";
import { Textarea } from "@/components/ui/textarea";
import { useEditPendingSet } from "@/features/workouts/hooks/useEditPendingSet.ts";
import { useWarmupEditor } from "@/features/workouts/hooks/useWarmupEditor.ts";
import AlternativesSheet from "@/features/workouts/components/workout-editor/AlternativesSheet.tsx";
import type { EnrichedExerciseRecord, ExerciseHistoryMap, SessionSet } from "@/features/workouts/workout.types.ts";
import { formatWeightPtBr, type ProgressionAdvice } from "@plato/shared";
import { LOAD_TYPE_HINT, LOAD_TYPE_LABEL } from "@/features/workouts/utils/movement.ts";
import { UNITS } from "@/core/constants/units.ts";

type ActiveExerciseCardProps = {
    record: EnrichedExerciseRecord;
    sessionId: number;
    history?: ExerciseHistoryMap;
};

const FIELD_SUFFIX = "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground";

const ActiveExerciseCard = ({ record, sessionId, history }: ActiveExerciseCardProps) => {
    const {
        showEquipmentWeight,
        toggleEquipmentWeight,
        advice,
        adviceChain,
        seed,
        activeSetNumber,
        handleSetConfirm,
        isPending,
        noteVisible,
        toggleNote,
        note,
        setNote,
        canChangePlan,
        alternativesOpen,
        openAlternatives,
        closeAlternatives,
        handleSubstitute,
        handleSkip,
        canSkipSet,
        handleSkipSet,
        isChangingPlan,
    } = useActiveExerciseCardLogic(record, sessionId, history);
    const { rewardFor, isNew } = useSetRewards(record, history);
    const editSet = useEditPendingSet();
    const warmup = useWarmupEditor(record, sessionId, seed.weight);

    const { state, refs, actions } = useActiveSetInput({
        exerciseId: record.exerciseId,
        setNumber: activeSetNumber,
        seed,
        onConfirm: (data) => handleSetConfirm(activeSetNumber, data),
        isPending,
    });

    const { weight, reps, rpe, equipmentWeight, wasSubmitted } = state;
    const { weightRef, repsRef, equipmentRef } = refs;
    const { setWeight, setReps, setRpe, setEquipmentWeight, handleConfirm, handleFieldKeyDown } = actions;

    // Scrolling the focused field into view is handled globally by
    // useKeepFocusedFieldVisible (mounted in Layout), which also covers the bar-weight
    // input and the note textarea that this card's ad-hoc handler used to miss.

    const totalSets = record.effectiveTargetSets;

    // Meia-casa de incremento é a tolerância: arredondamentos e anilhas diferentes
    // não devem virar aviso. Avisa e marca, nunca bloqueia — o set grava normalmente.
    const deviationAgainst = (
        prescription: ProgressionAdvice,
        value: number
    ): "up" | "down" | undefined => {
        if (prescription.suggestedWeight == null) return undefined;
        const tolerance = prescription.increment / 2;
        if (value > prescription.suggestedWeight + tolerance) return "up";
        if (value < prescription.suggestedWeight - tolerance) return "down";
        return undefined;
    };

    // Cada set concluído é julgado contra o que estava prescrito PARA ELE. Comparar
    // tudo contra a prescrição corrente marcaria como desvio todo set anterior a uma
    // mudança de carga — inclusive a que o próprio set causou.
    const logDeviation = (log: SessionSet, index: number) =>
        log.actualWeight === null ? undefined : deviationAgainst(adviceChain[index], log.actualWeight);

    const typedWeight = parseFloat(weight.replace(",", "."));
    const isOverPrescribed = advice.verdict !== "INCREASE"
        && Number.isFinite(typedWeight)
        && deviationAgainst(advice, typedWeight) === "up";

    // Pular só antes da primeira série — o servidor recusa com série registrada.
    // Trocar, pular e aquecer só com snapshot: sessão legada não tem SessionExercise.
    const exerciseActions: ExerciseAction[] = [
        ...(warmup.canWarmup ? [{ key: "warmup", label: "Aquecer", icon: ThermometerSun, onClick: warmup.open, active: record.warmupSets.length > 0 }] : []),
        { key: "note", label: "Nota", icon: NotebookPen, onClick: toggleNote, active: noteVisible },
        { key: "bar", label: "Barra", icon: Dumbbell, onClick: toggleEquipmentWeight, active: showEquipmentWeight },
        ...(canChangePlan ? [{ key: "swap", label: "Trocar", icon: ArrowLeftRight, onClick: openAlternatives, disabled: isChangingPlan }] : []),
        ...(canChangePlan && record.logs.length === 0 ? [{ key: "skip", label: "Pular", icon: SkipForward, onClick: handleSkip, disabled: isChangingPlan }] : []),
        // Depois da primeira série, o lugar do "Pular" é de "Pular série": o exercício já
        // começou, e o que sobra é decidir que hoje ficam menos séries.
        ...(canSkipSet ? [{ key: "skip-set", label: "Pular série", icon: SkipForward, onClick: handleSkipSet }] : []),
    ];

    // Só os vereditos que mudam a carga ganham chip; os neutros já estão na razão.
    const showVerdictChip = advice.verdict === "INCREASE" || advice.verdict === "DELOAD";

    const loadLabel = LOAD_TYPE_LABEL[record.exercise.loadType] ?? "Carga";
    const loadHint = LOAD_TYPE_HINT[record.exercise.loadType];

    return (
        <motion.div layout className="flex flex-col gap-2">
            {/* As séries feitas viram uma lista só, fora do card ativo: dentro dele
                aumentariam o [data-keyboard-anchor], e com o teclado aberto o botão
                de confirmar sairia da tela. */}
            {(record.logs.length > 0 || record.warmupSets.length > 0) && (
                <div className="rounded-2xl bg-card divide-y divide-border overflow-hidden">
                    <WarmupSummary sets={record.warmupSets} onClick={warmup.canWarmup ? warmup.open : undefined} />
                    {record.logs.map((log, index) => (
                        <CompletedSetRow
                            key={log.id}
                            log={log}
                            deviation={logDeviation(log, index)}
                            onEdit={editSet.isEditable(log) ? () => editSet.open(log) : undefined}
                            reward={rewardFor(log.id)}
                            isNew={isNew(log.id)}
                        />
                    ))}
                </div>
            )}

            {/* Keeping the whole card on screen — not just the focused input — is what
                keeps the RPE chips and the confirm button reachable with the keyboard up.
                Daí o gap-3 em vez de gap-4: passar de visualViewport.height − 32 derruba
                useKeepFocusedFieldVisible para o fallback que esconde o botão Confirmar. */}
            <motion.div
                layout
                data-keyboard-anchor
                className="border-2 border-primary/40 rounded-2xl bg-card p-4 flex flex-col gap-3"
            >
                {/* Título com a posição ("2/3") no lugar da barra em blocos e da linha de
                    progresso do topo, que diziam a mesma coisa. Chips só quando sinalizam:
                    subir/recuar e bi-set. "Manter" já está na razão, e o grupo muscular
                    não muda nada no meio da série. */}
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                        <h2 className="text-[20px] font-semibold tracking-[-0.02em] leading-tight text-foreground">
                            {record.exercise.name}
                        </h2>
                        <span
                            className="text-[13px] text-muted-foreground tabular-nums shrink-0"
                            aria-label={`Série ${activeSetNumber} de ${totalSets}`}
                        >
                            {activeSetNumber}/{totalSets}
                        </span>
                    </div>
                    {(showVerdictChip || record.group) && (
                        <div className="flex items-center flex-wrap gap-2">
                            {showVerdictChip && <ProgressionChip advice={advice} />}
                            <SessionGroupBadge group={record.group} />
                        </div>
                    )}
                    <span className="text-[13px] leading-snug text-muted-foreground line-clamp-2">
                        {advice.reason}
                    </span>
                    <ExerciseNotes
                        sessionId={sessionId}
                        exerciseId={record.exerciseId}
                        exerciseName={record.exercise.name}
                        observation={record.observation}
                        history={history}
                    />
                </div>

                {/* CARGA + REPS inputs */}
                <div data-tour="set-fields" className="flex gap-3 rounded-md">
                    {/* Unidade dentro do campo, no lugar do rótulo em cima: uma linha a
                        menos, e o número continua sendo o que se lê primeiro. */}
                    <label className="relative flex-1 min-w-0">
                        {/* type="text" e não "number": com "number" o browser descarta a
                            vírgula decimal do teclado pt-BR e "82,5" chega como "". */}
                        <input
                            ref={weightRef}
                            type="text"
                            inputMode="decimal"
                            enterKeyHint="next"
                            aria-label={loadLabel}
                            placeholder={seed.weight != null ? `${seed.weight}` : "0"}
                            value={weight}
                            onChange={(e) => setWeight(e.target.value)}
                            onKeyDown={handleFieldKeyDown("weight")}
                            disabled={isPending || wasSubmitted}
                            className="input-workout"
                        />
                        <span className={FIELD_SUFFIX} aria-hidden>{UNITS.WEIGHT}</span>
                    </label>

                    <label className="relative flex-1 min-w-0">
                        <input
                            ref={repsRef}
                            type="text"
                            inputMode="numeric"
                            enterKeyHint={showEquipmentWeight ? "next" : "done"}
                            aria-label="Repetições"
                            placeholder={record.targetReps.toString()}
                            value={reps}
                            onChange={(e) => setReps(e.target.value)}
                            onKeyDown={handleFieldKeyDown("reps")}
                            disabled={isPending || wasSubmitted}
                            className="input-workout"
                        />
                        <span className={FIELD_SUFFIX} aria-hidden>{UNITS.REPS}s</span>
                    </label>
                </div>

                {/* Só ocupa altura quando tem o que dizer. Avisa o desvio sem bloquear o
                    registro; para peso corporal/assistido, explica o que o número
                    significa — sem isso dá pra confundir carga extra com o peso corporal
                    inteiro (ex.: Dips). */}
                {(isOverPrescribed || loadHint) && (
                    <p className={cn(
                        "text-[12px] text-center -mt-1",
                        isOverPrescribed ? "text-destructive" : "text-muted-foreground"
                    )}>
                        {isOverPrescribed
                            ? `Acima do prescrito: ${formatWeightPtBr(advice.suggestedWeight!)} ${UNITS.WEIGHT}`
                            : `${loadLabel}: ${loadHint}`}
                    </p>
                )}

                {/* Equipment weight (optional). Uma linha compacta e não um campo do
                    tamanho de Carga/Reps: é um valor de montagem que quase nunca muda
                    entre séries. text-[16px] no input: abaixo disso o iOS dá zoom. */}
                {showEquipmentWeight && (
                    <label className="flex items-center justify-between gap-3 h-11 px-3 rounded-md bg-muted/50">
                        <span className="text-[13px] text-muted-foreground">Peso da barra</span>
                        <span className="flex items-center gap-1.5">
                            <input
                                ref={equipmentRef}
                                type="text"
                                inputMode="decimal"
                                enterKeyHint="done"
                                aria-label="Peso da barra"
                                placeholder="0"
                                value={equipmentWeight}
                                onChange={(e) => setEquipmentWeight(e.target.value)}
                                onKeyDown={handleFieldKeyDown("equipment")}
                                disabled={isPending || wasSubmitted}
                                className="w-16 h-8 rounded-md bg-muted border border-border text-center text-[16px] font-medium tabular-nums text-foreground focus:outline-none focus:border-primary"
                            />
                            <span className="text-[13px] text-muted-foreground">{UNITS.WEIGHT}</span>
                        </span>
                    </label>
                )}

                {/* RPE selector */}
                <div data-tour="set-rpe" className="flex items-center gap-2 rounded-md">
                    <span className="text-[13px] text-muted-foreground w-8 shrink-0">RPE</span>
                    <div className="flex-1 min-w-0">
                        <RpeSelector value={rpe} onChange={setRpe} disabled={isPending || wasSubmitted} />
                    </div>
                </div>

                {/* Note textarea (optional) — sem override de font-size: o base do
                    Textarea é 16px no mobile, e abaixo disso o iOS dá zoom ao focar. */}
                {noteVisible && (
                    <Textarea
                        placeholder="Observações sobre o exercício..."
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="resize-none min-h-[64px]"
                        rows={2}
                    />
                )}

                {/* Confirm button */}
                <motion.button
                    data-tour="set-confirm"
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    onClick={handleConfirm}
                    disabled={isPending || wasSubmitted || !weight || !reps}
                    className={cn(
                        "btn-session-confirm",
                        (isPending || wasSubmitted || !weight || !reps) && "opacity-40 cursor-not-allowed"
                    )}
                >
                    {isPending || wasSubmitted ? (
                        <span className="flex items-center justify-center gap-2">
                            <Loader2 className="size-4 animate-spin" />
                            Confirmando...
                        </span>
                    ) : (
                        `Confirmar ${UNITS.SINGLE_SET} ${activeSetNumber}`
                    )}
                </motion.button>

                {/* Dentro do card agora que ele encolheu: título, chips, rótulos e a
                    barra em blocos saíram, e uma linha de ícones de 40px cabe no lugar
                    deles sem passar da altura que o teclado deixa (ver o comentário do
                    data-keyboard-anchor). */}
                <ExerciseActionBar actions={exerciseActions} />
            </motion.div>

            {/* Mesma sheet do editor de treino: aqui a escolha vira uma chamada de
                API, lá vira troca no rascunho. */}
            <AlternativesSheet
                target={alternativesOpen ? record.exercise : null}
                onClose={closeAlternatives}
                onSelect={handleSubstitute}
                isPending={isChangingPlan}
            />
            <WarmupSheet exerciseName={record.exercise.name} editor={warmup} />
            <EditSetSheet
                exerciseName={record.exercise.name}
                log={editSet.editing}
                onClose={editSet.close}
                onSave={editSet.save}
                onRemove={editSet.remove}
            />
        </motion.div>
    );
};

export default ActiveExerciseCard;
