import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils.ts";

export type ExerciseAction = {
    key: string;
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    /** Liga/desliga, como a barra e a nota: aceso enquanto está ligado. */
    active?: boolean;
    disabled?: boolean;
};

type ExerciseActionBarProps = {
    actions: ExerciseAction[];
};

/**
 * As ações do exercício à vista, abaixo do card. Antes ficavam num ⋯ que ninguém abria,
 * e "Pular" já tinha saído de lá pelo mesmo motivo. Fora do card de propósito: dentro ele
 * aumentaria o [data-keyboard-anchor] e empurraria o Confirmar para fora da tela com o
 * teclado aberto.
 */
const ExerciseActionBar = ({ actions }: ExerciseActionBarProps) => {
    if (actions.length === 0) return null;

    return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 py-0.5">
            {actions.map(({ key, label, icon: Icon, onClick, active, disabled }) => (
                <button
                    key={key}
                    type="button"
                    onClick={onClick}
                    disabled={disabled}
                    aria-pressed={active}
                    className={cn(
                        "h-9 px-3.5 rounded-full shrink-0 flex items-center gap-1.5 text-[13px] transition-colors disabled:opacity-40",
                        active
                            ? "bg-foreground/10 text-foreground"
                            : "bg-card text-muted-foreground border border-border"
                    )}
                >
                    <Icon className="size-4" aria-hidden />
                    {label}
                </button>
            ))}
        </div>
    );
};

export default ExerciseActionBar;
