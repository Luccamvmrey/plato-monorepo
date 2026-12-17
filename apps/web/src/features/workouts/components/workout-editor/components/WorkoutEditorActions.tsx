import { Button } from "@/components/ui/button.tsx";
import { Save } from "lucide-react";
import { AnimatedCheck } from "@/core/components/AnimatedCheck.tsx";
import { useKeyboardOpen } from "@/core/hooks/useKeyboardOpen.ts";
import { FloatingActionBar } from "@/core/components/FloatingActionBar.tsx";
import { cn } from "@/lib/utils";

interface WorkoutEditorActionsProps {
    formId: string;
    isSaving?: boolean;
    isSuccess?: boolean;
}

export const WorkoutEditorActions = ({ formId, isSaving, isSuccess }: WorkoutEditorActionsProps) => {
    const isKeyboardOpen = useKeyboardOpen();

    return (
        // Salvar nunca é a próxima ação no meio de um campo de séries/reps, e com o
        // teclado aberto esta faixa é justamente a região ocluída.
        <FloatingActionBar aboveNav hidden={isKeyboardOpen}>
            <Button
                form={formId}
                variant="default"
                className={cn(
                    "w-full h-12 rounded-2xl font-medium tracking-tight gap-2 transition-colors duration-150",
                    isSuccess && "bg-success text-success-foreground hover:bg-success/90 disabled:opacity-100"
                )}
                type="submit"
                disabled={isSaving || isSuccess}
            >
                {isSuccess ? (
                    <AnimatedCheck className="size-5" />
                ) : (
                    <Save data-icon="inline-start" />
                )}
                {isSaving ? "Salvando..." : isSuccess ? "Salvo" : "Salvar treino"}
            </Button>
        </FloatingActionBar>
    );
};
