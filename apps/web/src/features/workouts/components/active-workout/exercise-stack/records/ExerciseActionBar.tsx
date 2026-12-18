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
 * As ações do exercício à vista, numa linha no pé do card. Antes ficavam num ⋯ que
 * ninguém abria. Cada uma tem o nome embaixo: só com ícone, ninguém adivinhava que o
 * termômetro era o aquecimento. O alvo de toque é a coluna inteira (44 pt de largura
 * no mínimo), e o estado ligado (barra, nota, aquecimento) aparece aceso.
 */
const ExerciseActionBar = ({ actions }: ExerciseActionBarProps) => {
    if (actions.length === 0) return null;

    return (
        <div data-tour="exercise-actions" className="flex items-start justify-center gap-1 rounded-xl">
            {actions.map(({ key, label, icon: Icon, onClick, active, disabled }) => (
                <button
                    key={key}
                    type="button"
                    onClick={onClick}
                    disabled={disabled}
                    aria-pressed={active}
                    className="group flex-1 max-w-[72px] min-w-11 flex flex-col items-center gap-1 py-0.5 disabled:opacity-40"
                >
                    <span
                        className={cn(
                            "size-10 rounded-full flex items-center justify-center transition-colors",
                            active ? "bg-primary/15 text-primary" : "bg-muted/60 text-muted-foreground"
                        )}
                    >
                        <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <span
                        className={cn(
                            "text-[11px] leading-none truncate max-w-full",
                            active ? "text-primary" : "text-muted-foreground"
                        )}
                    >
                        {label}
                    </span>
                </button>
            ))}
        </div>
    );
};

export default ExerciseActionBar;
