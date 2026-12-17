import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";

interface FinishWorkoutDialogProps {
    isOpen: boolean;
    setOpen: (open: boolean) => void;
    onConfirm: () => void;
    /** Séries planejadas que ainda não foram feitas (pulados não contam). */
    remainingSets: number;
}

export const FinishWorkoutDialog = ({
    isOpen,
    setOpen,
    onConfirm,
    remainingSets,
}: FinishWorkoutDialogProps) => {
    return (
        <AlertDialog open={isOpen} onOpenChange={setOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Finalizar mesmo assim?</AlertDialogTitle>
                    <AlertDialogDescription>
                        {remainingSets > 0
                            ? `${remainingSets === 1 ? "Falta 1 série" : `Faltam ${remainingSets} séries`} deste treino. O que você já registrou fica salvo.`
                            : "Ainda há exercícios abertos neste treino. O que você já registrou fica salvo."}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Continuar treino</AlertDialogCancel>
                    <AlertDialogAction 
                        onClick={onConfirm}
                        className="bg-emerald-600 hover:bg-emerald-700"
                    >
                        Finalizar agora
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
};
