import { AnimatedCheck } from "@/core/components/AnimatedCheck.tsx";
import { cn } from "@/lib/utils.ts";
import { motion, type Variants } from "framer-motion";
import { FloatingActionBar } from "@/core/components/FloatingActionBar.tsx";
import { ArrowLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { InlineErrorBanner } from "@/core/components/InlineErrorBanner";
import { useKeyboardOpen } from "@/core/hooks/useKeyboardOpen.ts";
import { useProgramEditorLogic } from "@/features/workouts/hooks/useProgramEditorLogic.ts";
import ProgramCycleEditor from "@/features/workouts/components/program/ProgramCycleEditor.tsx";

const enterAnimation: Variants = {
    hidden: { opacity: 0, y: 10 },
    show: {
        opacity: 1,
        y: 0,
        transition: { type: "spring", stiffness: 380, damping: 28, delay: 0.04 },
    },
};

const ProgramEditorPage = () => {
    const {
        isNew,
        name,
        setName,
        description,
        setDescription,
        selectedWorkouts,
        availableWorkouts,
        addWorkout,
        removeWorkout,
        moveWorkout,
        handleSubmit,
        handleCancel,
        canSubmit,
        missingHint,
        isPending,
        isSaved,
        isLoading,
        submitError,
    } = useProgramEditorLogic();

    const isKeyboardOpen = useKeyboardOpen();

    if (isLoading) {
        return (
            <div className="flex flex-col gap-4 mt-4">
                <Skeleton className="h-[52px] w-full rounded-xl" />
                <Skeleton className="h-[92px] w-full rounded-xl" />
                <Skeleton className="h-[220px] w-full rounded-xl" />
            </div>
        );
    }

    return (
        <motion.div
            variants={enterAnimation}
            initial="hidden"
            animate="show"
            className="h-full flex flex-col gap-5 mb-[100px]"
        >
            <div className="flex flex-row items-center gap-1 py-2">
                <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full relative tap-target -ml-2"
                    onClick={handleCancel}
                    aria-label="Voltar para programas"
                >
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-[24px] font-semibold tracking-[-0.03em]">
                    {isNew ? "Novo programa" : "Editar programa"}
                </h1>
            </div>

            <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <Label htmlFor="program-name" className="text-[13px] font-normal text-muted-foreground ml-1">Nome</Label>
                    <Input
                        id="program-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Rotação A–E"
                        className="h-12 text-lg font-medium tracking-tight"
                        autoComplete="off"
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <Label htmlFor="program-description" className="text-[13px] font-normal text-muted-foreground ml-1">Descrição (opcional)</Label>
                    <Textarea
                        id="program-description"
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="Push / Pull / Legs, 5 treinos"
                        rows={2}
                    />
                </div>
            </div>

            <ProgramCycleEditor
                selectedWorkouts={selectedWorkouts}
                availableWorkouts={availableWorkouts}
                onAdd={addWorkout}
                onRemove={removeWorkout}
                onMove={moveWorkout}
            />

            {submitError && <InlineErrorBanner message={submitError} />}

            {/* Mesmo padrão da WorkoutEditorActions: barra fixa acima da NavBar, que
                some com o teclado aberto — salvar nunca é a próxima ação enquanto se
                digita o nome, e é justamente essa faixa que o teclado oclui. */}
            {missingHint && (
                <p className="text-[13px] text-muted-foreground text-center">{missingHint}</p>
            )}

            <FloatingActionBar aboveNav hidden={isKeyboardOpen}>
                <Button
                    className={cn(
                        "w-full h-12 rounded-2xl font-medium tracking-[-0.01em] gap-2 transition-colors duration-150",
                        isSaved && "bg-success text-success-foreground hover:bg-success/90 disabled:opacity-100"
                    )}
                    onClick={handleSubmit}
                    disabled={!canSubmit || isSaved}
                >
                    {isSaved
                        ? <AnimatedCheck className="size-5" />
                        : isPending ? <Spinner data-icon="inline-start" /> : <Save data-icon="inline-start" />}
                    {isSaved ? (isNew ? "Criado" : "Salvo") : isPending ? "Salvando..." : isNew ? "Criar programa" : "Salvar programa"}
                </Button>
            </FloatingActionBar>
        </motion.div>
    );
};

export default ProgramEditorPage;
